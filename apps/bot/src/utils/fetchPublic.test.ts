import assert from "node:assert/strict";
import { createServer, type RequestListener } from "node:http";
import { isIP, type AddressInfo } from "node:net";
import test, { type TestContext } from "node:test";
import { fetchPublic, privateAddresses } from "./fetchPublic.js";

const REFUSED = /not on the public internet/u;
const soon = () => AbortSignal.timeout(5_000);

/** A web server on this computer, and what it was asked for. */
async function serve(t: TestContext, answer: RequestListener) {
  const asked: string[] = [];
  const server = createServer((request, response) => {
    asked.push(request.url!);
    answer(request, response);
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const { port } = server.address() as AddressInfo;
  return { asked, port, at: `http://127.0.0.1:${port}` };
}

/** Counts 127.0.0.1 as public, so the test's own server can be reached. */
function allowServer(t: TestContext) {
  const check = privateAddresses.check.bind(privateAddresses);
  t.mock.method(
    privateAddresses,
    "check",
    (address: string, family: "ipv4" | "ipv6") =>
      address !== "127.0.0.1" && check(address, family),
  );
}

async function read(address: string) {
  const chunks: Buffer[] = [];
  for await (const chunk of await fetchPublic(address, soon()))
    chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString();
}

test("tells public addresses from the rest", () => {
  const isPrivate = (address: string) =>
    privateAddresses.check(address, isIP(address) === 6 ? "ipv6" : "ipv4");
  for (const address of [
    "0.0.0.0",
    "10.1.2.3",
    "100.64.0.1",
    "127.0.0.1",
    "127.9.9.9",
    "169.254.0.1",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "224.0.0.1",
    "255.255.255.255",
    "::",
    "::1",
    "::ffff:10.1.2.3",
    "fc00::1",
    "fd12::1",
    "fe80::1",
    "ff02::1",
    "64:ff9b::a01:203",
    "2002:a01:203::1",
  ])
    assert.equal(isPrivate(address), true, address);
  for (const address of [
    "1.1.1.1",
    "9.255.255.255",
    "100.63.0.1",
    "128.0.0.1",
    "169.253.0.1",
    "172.15.0.1",
    "172.32.0.1",
    "192.167.0.1",
    "2001:4860:4860::8888",
    "2606:4700::1111",
  ])
    assert.equal(isPrivate(address), false, address);
});

test("never asks a private address, however it is written", async (t) => {
  const { asked, port } = await serve(t, (_, response) => response.end("no"));
  for (const host of [
    "127.0.0.1",
    "127.1",
    "0x7f.0.0.1",
    "2130706433",
    "0.0.0.0",
    "[::1]",
    "[::ffff:127.0.0.1]",
    // A name that leads to one.
    "localhost",
  ])
    await assert.rejects(
      fetchPublic(`http://${host}:${port}/`, soon()),
      REFUSED,
      host,
    );
  await assert.rejects(
    fetchPublic(`https://localhost:${port}/`, soon()),
    REFUSED,
  );
  assert.deepEqual(asked, []);
});

test("only asks web servers", async () => {
  for (const address of ["file:///a.png", "ftp://1.1.1.1/", "data:,a", "a"])
    await assert.rejects(fetchPublic(address, soon()), address);
});

test("follows a redirect, but never to a private address", async (t) => {
  allowServer(t);
  const { asked, port, at } = await serve(t, (request, response) => {
    const to = new URL(request.url!, "http://a").searchParams.get("to");
    if (to) response.writeHead(302, { location: to }).end("moved");
    else response.end("picture");
  });
  const via = (to: string) => `${at}/?to=${encodeURIComponent(to)}`;
  assert.equal(await read(via("/logo.png")), "picture");
  assert.equal(await read(via(via(`${at}/logo.png`))), "picture");

  asked.length = 0;
  for (const to of [
    "http://10.0.0.1/",
    `http://127.0.0.2:${port}/`,
    `//[::1]:${port}/`,
  ])
    await assert.rejects(fetchPublic(via(to), soon()), REFUSED, to);
  await assert.rejects(fetchPublic(via("file:///a.png"), soon()));
  assert.equal(asked.length, 4);
});

test("gives up on endless redirects, errors and slow answers", async (t) => {
  allowServer(t);
  const { asked, at } = await serve(t, (request, response) => {
    if (request.url === "/round")
      response.writeHead(302, { location: "/round" }).end();
    else if (request.url === "/slow") response.write("the start");
    else response.writeHead(404).end("missing");
  });
  await assert.rejects(fetchPublic(`${at}/round`, soon()), /redirects/u);
  assert.equal(asked.length, 6);
  await assert.rejects(fetchPublic(`${at}/gone`, soon()), /404/u);
  const slow = await fetchPublic(`${at}/slow`, AbortSignal.timeout(300));
  await assert.rejects(async () => {
    for await (const chunk of slow) assert.equal(String(chunk), "the start");
  });
});
