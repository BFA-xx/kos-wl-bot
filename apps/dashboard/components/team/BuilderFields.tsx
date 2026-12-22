"use client";

import { useId, useState, type ReactNode } from "react";
import { IconClose, IconPlus } from "@/components/icons";
import type { RaffleDraft } from "@/lib/raffle-draft";
import type { GuildMeta } from "./useBuilderData";

export function Field({
  label,
  hint,
  className = "",
  children,
}: {
  label: string;
  hint?: ReactNode;
  className?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold">
        {label}
      </label>
      {children(id)}
      {hint ? <p className="mt-1.5 text-sm text-kos-muted">{hint}</p> : null}
    </div>
  );
}

/** A whole-line on/off switch with its explanation. */
export function Switch({
  label,
  hint,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="kos-focus flex min-h-16 w-full items-center gap-4 border-t border-kos-border py-2.5 text-left disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-snug">{label}</span>
        <span className="block text-sm text-kos-muted">{hint}</span>
      </span>
      <span aria-hidden className="kos-toggle" />
    </button>
  );
}

/** A row of choices where one or more can be on. */
export function Choices({
  label,
  options,
  selected,
  onToggle,
  disabled,
}: {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => {
        const on = selected.includes(option.value);
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onToggle(option.value)}
            className={`kos-focus min-h-11 rounded-xl px-3.5 text-[15px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              on
                ? "bg-kos-primary text-kos-on"
                : "bg-kos-card text-kos-fg hover:bg-white/10"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Which server the settings below are for. With one server there is no choice. */
export function ServerField({
  servers,
  value,
  onChange,
  disabled,
}: {
  servers: { guildId: string; name: string }[];
  value: string;
  onChange: (guildId: string) => void;
  disabled?: boolean;
}) {
  if (servers.length < 2) return null;
  return (
    <Field label="Server" className="max-w-md">
      {(id) => (
        <select
          id={id}
          className="kos-input min-h-11"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {servers.map((server) => (
            <option key={server.guildId} value={server.guildId}>
              {server.name}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

/** Any number of channels or roles: the chosen ones, and a list to add from. */
export function ManyPicker({
  label,
  hint,
  add,
  options,
  selected,
  onChange,
  max,
  mark,
  disabled,
}: {
  label: string;
  hint?: string;
  /** The words on the add button: "Add a channel". */
  add: string;
  options: { id: string; name: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  max: number;
  mark: "#" | "@";
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const names = new Map(options.map((option) => [option.id, option.name]));
  const typed = filter.trim().toLowerCase();
  const found = options.filter(
    (option) =>
      !selected.includes(option.id) &&
      option.name.toLowerCase().includes(typed),
  );
  const full = selected.length >= max;
  return (
    <div role="group" aria-label={label} className="min-w-0">
      <p className="text-[15px] font-semibold">{label}</p>
      {hint ? <p className="mt-0.5 text-sm text-kos-muted">{hint}</p> : null}
      <div className="mt-2 flex flex-wrap gap-2">
        {selected.map((id) => (
          <button
            key={id}
            type="button"
            disabled={disabled}
            aria-label={`Remove ${names.get(id) ?? id}`}
            onClick={() => onChange(selected.filter((item) => item !== id))}
            className="kos-focus inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl bg-kos-card px-3.5 text-[15px] font-medium hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="truncate">
              {mark}
              {names.get(id) ?? id}
            </span>
            <IconClose
              width={14}
              height={14}
              className="shrink-0 text-kos-muted"
            />
          </button>
        ))}
        {disabled ? (
          selected.length === 0 ? (
            <span className="text-[15px] text-kos-muted">None</span>
          ) : null
        ) : (
          <button
            type="button"
            aria-expanded={open}
            disabled={full}
            onClick={() => setOpen((value) => !value)}
            className="kos-focus inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-[15px] font-medium underline-offset-4 hover:underline disabled:opacity-60"
          >
            <IconPlus width={16} height={16} strokeWidth={2.25} />
            {full ? `${max} is the most` : add}
          </button>
        )}
      </div>
      {open && !disabled && !full ? (
        <div className="mt-2 rounded-xl border border-kos-border p-2">
          <input
            autoFocus
            aria-label={`Search: ${add}`}
            placeholder="Search"
            className="kos-input min-h-11"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setOpen(false);
              // It sits in a form that Enter would send.
              if (event.key === "Enter") {
                event.preventDefault();
                if (found[0]) onChange([...selected, found[0].id]);
                setFilter("");
              }
            }}
          />
          <ul className="mt-1 max-h-56 overflow-y-auto">
            {found.map((option) => (
              <li key={option.id}>
                <button
                  type="button"
                  onClick={() => {
                    onChange([...selected, option.id]);
                    setFilter("");
                  }}
                  className="kos-focus min-h-11 w-full rounded-lg px-3 text-left text-[15px] hover:bg-white/[0.06]"
                >
                  {mark}
                  {option.name}
                </button>
              </li>
            ))}
            {found.length === 0 ? (
              <li className="px-3 py-3 text-sm text-kos-muted">
                {options.length === 0
                  ? "Discord didn’t send a list. Try again in a minute."
                  : "Nothing else matches."}
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function RolePicker({
  meta,
  roles,
  onChange,
}: {
  meta: GuildMeta | null;
  roles: RaffleDraft["roles"];
  onChange: (roles: RaffleDraft["roles"]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const chosen = new Set(roles.map((role) => role.roleId));
  const typed = filter.trim();
  const found = (meta?.roles ?? []).filter(
    (role) =>
      !chosen.has(role.id) &&
      role.name.toLowerCase().includes(typed.toLowerCase()),
  );
  // Without the bot's role list, a role can still be added by its Discord ID.
  const byId = meta && !meta.hasBotToken;
  const idReady = /^\d{5,25}$/u.test(typed) && !chosen.has(typed);
  const add = (roleId: string, roleName: string) => {
    onChange([...roles, { roleId, roleName }]);
    setFilter("");
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {roles.map((role) => (
          <button
            key={role.roleId}
            type="button"
            aria-label={`Remove ${role.roleName}`}
            onClick={() =>
              onChange(roles.filter((item) => item.roleId !== role.roleId))
            }
            className="kos-focus inline-flex min-h-11 items-center gap-2 rounded-xl bg-kos-card px-3.5 text-[15px] font-medium hover:bg-white/10"
          >
            {role.roleName}
            <IconClose width={14} height={14} className="text-kos-muted" />
          </button>
        ))}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="kos-focus inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-[15px] font-medium underline-offset-4 hover:underline"
        >
          <IconPlus width={16} height={16} strokeWidth={2.25} />
          {roles.length ? "Add another role" : "Limit to a role"}
        </button>
      </div>
      {open ? (
        <div className="mt-2 rounded-xl border border-kos-border p-2">
          <div className="flex gap-2">
            <input
              autoFocus
              aria-label={byId ? "Role ID" : "Find a role"}
              placeholder={byId ? "Paste a Discord role ID" : "Find a role"}
              className="kos-input min-h-11"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.stopPropagation();
                  setOpen(false);
                }
                // It sits in a form that Enter would send.
                if (event.key !== "Enter") return;
                event.preventDefault();
                if (byId ? idReady : found[0])
                  add(
                    byId ? typed : found[0]!.id,
                    byId ? typed : found[0]!.name,
                  );
              }}
            />
            {byId ? (
              <button
                type="button"
                className="kos-btn"
                disabled={!idReady}
                onClick={() => add(typed, typed)}
              >
                Add
              </button>
            ) : null}
          </div>
          {byId ? null : (
            <ul className="mt-1 max-h-56 overflow-y-auto">
              {found.map((role) => (
                <li key={role.id}>
                  <button
                    type="button"
                    onClick={() => add(role.id, role.name)}
                    className="kos-focus min-h-11 w-full rounded-lg px-3 text-left text-[15px] hover:bg-white/[0.06]"
                  >
                    {role.name}
                  </button>
                </li>
              ))}
              {found.length === 0 ? (
                <li className="px-3 py-3 text-sm text-kos-muted">
                  {meta ? "No other role matches." : "Loading roles…"}
                </li>
              ) : null}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function ChannelField({
  label,
  hint,
  empty,
  meta,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  /** What leaving it unset means. */
  empty: string;
  meta: GuildMeta | null;
  value: string;
  onChange: (value: string) => void;
}) {
  const known = meta?.channels.some((channel) => channel.id === value);
  return (
    <Field label={label} hint={hint}>
      {(id) =>
        meta && !meta.hasBotToken ? (
          <input
            id={id}
            inputMode="numeric"
            className="kos-input min-h-12"
            placeholder="Channel ID"
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        ) : (
          <select
            id={id}
            className="kos-input min-h-12"
            value={value}
            disabled={!meta}
            onChange={(event) => onChange(event.target.value)}
          >
            <option value="">{meta ? empty : "Loading channels…"}</option>
            {value && meta && !known ? (
              <option value={value}>Channel {value}</option>
            ) : null}
            {meta?.channels.map((channel) => (
              <option key={channel.id} value={channel.id}>
                #{channel.name}
              </option>
            ))}
          </select>
        )
      }
    </Field>
  );
}
