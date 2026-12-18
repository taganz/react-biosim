"use client";

import { useEffect, useRef } from "react";
import CheckboxInput from "@/components/global/inputs/CheckboxInput";
import NumberInput from "@/components/global/inputs/NumberInput";
import { ItemGroup, toggleGroup } from "@/simulation/creature/brain/sensorActionGroups";
import { useLang, useT } from "@/components/i18n/useLang";
import { groupText } from "@/components/i18n/groupText";

const getPrettyName = (name: string) => name.replace(/([A-Z])/g, " $1").trim();

// The sensors or the actions of the Scenario tab, in groups of related items. The checkbox of a
// group ticks or unticks all of its items at once. At least one item must stay enabled.
export default function ItemGroupsInput<Name extends string>({
  idPrefix, groups, enabled, onChangeEnabled, cost, onChangeCost, hasCost = () => true,
}: {
  idPrefix: string;
  groups: ItemGroup<Name>[];
  enabled: Name[];
  onChangeEnabled: (enabled: Name[]) => void;
  cost: (name: Name) => number;
  onChangeCost: (name: Name, value: number) => void;
  hasCost?: (name: Name) => boolean;
}) {
  const t = useT();
  const lang = useLang();
  const toggleItem = (name: Name, checked: boolean) => {
    if (checked) onChangeEnabled([...enabled, name]);
    else if (enabled.length > 1) onChangeEnabled(enabled.filter((item) => item !== name));
  };

  return (
    <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
      {groups.map((group) => {
        const count = group.items.filter((item) => enabled.includes(item)).length;
        // the group holds every enabled item, all of its own: unticking it would leave nothing enabled
        const isLocked = count === group.items.length && count === enabled.length;
        const text = groupText(group, lang);
        return (
          <fieldset key={group.id} className="flex flex-col gap-2 rounded-sm border border-grey-mid p-3">
            <div className="flex items-center gap-2">
              <GroupCheckbox
                id={`${idPrefix}-group-${group.id}`}
                count={count}
                total={group.items.length}
                disabled={isLocked}
                onChange={(checked) => onChangeEnabled(toggleGroup(enabled, group, checked))}
              />
              <label htmlFor={`${idPrefix}-group-${group.id}`} className="grow font-bold">
                {text.title}
              </label>
              <span className="text-xs text-grey-light">{count}/{group.items.length}</span>
            </div>
            <p className="text-xs text-grey-light">
              {text.description}
              {isLocked && " " + t({
                en: "It holds every enabled item, so it cannot be unticked.",
                es: "Contiene todo lo que está activado, así que no se puede desmarcar.",
                ca: "Conté tot el que està activat, així que no es pot desmarcar.",
              })}
            </p>
            {group.items.length > 1 && (
              <div className="flex flex-col gap-1 border-t border-grey-mid pt-2 pl-2">
                {group.items.map((name) => (
                  <Item key={name} idPrefix={idPrefix} name={name} isEnabled={enabled.includes(name)}
                    onToggle={toggleItem} cost={cost} onChangeCost={onChangeCost} hasCost={hasCost} />
                ))}
              </div>
            )}
            {/* a group of one item: its checkbox is the group's, only the cost is shown */}
            {group.items.length === 1 && enabled.includes(group.items[0]) && hasCost(group.items[0]) && (
              <CostInput value={cost(group.items[0])} onChange={(value) => onChangeCost(group.items[0], value)} />
            )}
          </fieldset>
        );
      })}
    </div>
  );
}

function Item<Name extends string>({ idPrefix, name, isEnabled, onToggle, cost, onChangeCost, hasCost }: {
  idPrefix: string;
  name: Name;
  isEnabled: boolean;
  onToggle: (name: Name, checked: boolean) => void;
  cost: (name: Name) => number;
  onChangeCost: (name: Name, value: number) => void;
  hasCost: (name: Name) => boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <CheckboxInput
        id={`${idPrefix}-${name}`}
        label={getPrettyName(name)}
        checked={isEnabled}
        onChange={(checked) => onToggle(name, checked)}
      />
      {isEnabled && hasCost(name) && (
        <CostInput value={cost(name)} onChange={(value) => onChangeCost(name, value)} />
      )}
    </div>
  );
}

// ticked when every item is enabled, half-ticked when some are
function GroupCheckbox({ id, count, total, disabled, onChange }: {
  id: string;
  count: number;
  total: number;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const isPartial = count > 0 && count < total;
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = isPartial;
  }, [isPartial]);
  return (
    <input
      ref={ref}
      id={id}
      type="checkbox"
      checked={count === total}
      disabled={disabled}
      // a half-ticked group is ticked whole
      onChange={() => onChange(count < total)}
      className="inline-block h-4 w-4 min-w-0 shrink-0 bg-grey-mid p-2 disabled:opacity-50"
    />
  );
}

// the cost of a sensor or an action
function CostInput({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const t = useT();
  return (
    <div className="ml-6 w-32 text-xs">
      <NumberInput
        label={<span className="text-xs">{t({ en: "Cost", es: "Coste", ca: "Cost" })}</span>}
        value={value}
        onChange={onChange}
        step={0.01}
        min={0}
      />
    </div>
  );
}
