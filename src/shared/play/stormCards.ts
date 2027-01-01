/** An empty or missing deck gives no verdict. A mixed deck rules itself out. */
export function stormCards<Member extends object>(
  members: readonly Member[] | undefined,
  cardType: (this: void, member: Member) => string | undefined
) {
  if (!members?.[0]) {
    return undefined;
  }
  return members.every((member) => cardType(member) === 'card-storm');
}
