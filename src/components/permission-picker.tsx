import { PERMISSION_GROUPS } from "@/lib/permissions";
import { cx } from "./ui";

/**
 * Grouped permission checkboxes for role forms. Permissions the editor does not hold are shown
 * but locked (the server enforces the same rule).
 */
export function PermissionPicker({ selected, grantable }: { selected: string[]; grantable: Set<string> }) {
  return (
    <div className="space-y-3">
      {PERMISSION_GROUPS.map((g) => (
        <fieldset key={g.key} className="rounded-xl border border-line">
          <legend className="sr-only">{g.label}</legend>
          <div className="border-b border-line bg-navy-50/50 px-4 py-2.5">
            <div className="text-[13px] font-semibold text-navy-900">{g.label}</div>
            <div className="text-xs text-navy-400">{g.description}</div>
          </div>
          <div className="divide-y divide-line">
            {g.items.map((item) => {
              const locked = !grantable.has(item.key) && !selected.includes(item.key);
              return (
                <label key={item.key} className={cx("flex items-start gap-3 px-4 py-3 transition", locked ? "cursor-not-allowed opacity-55" : "cursor-pointer hover:bg-navy-50/50")}>
                  <input type="checkbox" name="permissions" value={item.key} defaultChecked={selected.includes(item.key)} disabled={locked} className="mt-0.5 size-4 rounded border-line-strong" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-navy-800">{item.label}</span>
                    <span className="block text-xs leading-5 text-navy-400">{locked ? "You can only grant permissions you hold yourself." : item.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
