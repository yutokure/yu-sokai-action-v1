// Keep the published graph inside MOD3's existing scalar parameter contract.
export const FANTASY_EXPLORATION_NODE = "fantasy-exploration-v2";

const MAX_CONVERGENCE_MEMBERS = 8;
const MEMBER = /^member([0-7])$/;
const grammarList = value => typeof value === "string" && value ? value.split("+") : [];

function encodePairs(fields) {
  return Object.entries(fields).flatMap(([key, raw]) => {
    const value = Array.isArray(raw) && raw.every(item => typeof item === "string") ? raw.join("+") : raw;
    if (!["number", "string", "boolean"].includes(typeof value)) {
      throw new TypeError(`Invalid Fantasy Realms profile field ${key}`);
    }
    return [key, value];
  });
}

function decodePairs(entries) {
  const pairs = [];
  if (!Array.isArray(entries)) return {};
  for (let index = 0; index + 1 < Math.min(64, entries.length); index += 2) {
    const key = entries[index];
    if (typeof key === "string") pairs.push([key, entries[index + 1]]);
  }
  return Object.fromEntries(pairs);
}

function decodeNatural(fields) {
  return typeof fields.variants === "string" ? { ...fields, variants: grammarList(fields.variants) } : fields;
}

export function encodeFantasyExplorationProfile(profile) {
  const { naturalProfile, convergence, convergenceProfiles, ...fields } = profile;
  const members = (convergenceProfiles || []).slice(0, MAX_CONVERGENCE_MEMBERS);
  return {
    ...fields,
    ...(convergence?.length ? { convergence: convergence.map(group => Array.isArray(group) ? group.join("+") : group) } : {}),
    ...(naturalProfile ? { naturalProfile: encodePairs(naturalProfile) } : {}),
    ...Object.fromEntries(members.map(({ naturalProfile: natural, ...member }, index) => [
      `member${index}`, encodePairs({ ...member,
        ...Object.fromEntries(Object.entries(natural || {}).map(([key, value]) => [`natural.${key}`, value]))
      })
    ]))
  };
}

export function decodeFantasyExplorationProfile(params) {
  const { naturalProfile, ...fields } = params;
  const memberEntries = Object.entries(fields).filter(([key]) => MEMBER.test(key));
  const convergenceProfiles = memberEntries.sort(([left], [right]) => left.localeCompare(right)).map(([key, entries]) => {
    delete fields[key];
    const { grammars, ...member } = decodePairs(entries);
    const natural = Object.fromEntries(Object.entries(member)
      .filter(([name]) => name.startsWith("natural.")).map(([name, value]) => {
        delete member[name];
        return [name.slice("natural.".length), value];
      }));
    return { ...member, grammars: grammarList(grammars),
      naturalProfile: Object.keys(natural).length ? decodeNatural(natural) : null };
  });
  return {
    ...fields,
    ...(naturalProfile ? { naturalProfile: decodeNatural(decodePairs(naturalProfile)) } : {}),
    ...(convergenceProfiles.length ? { convergenceProfiles } : {})
  };
}
