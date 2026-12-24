import type { RoomingSelection } from '../data/toursData';

/**
 * Shown wherever a solo traveler can choose twin share. Keep it in step with
 * section 2.4 of the booking terms.
 */
export const NO_ROOMMATE_RULE =
  'If we cannot find a roommate for you, you have a room of your own and the single supplement applies.';

/**
 * How many travelers pay the single supplement. A solo traveler in a double
 * room has it to themselves, so it counts as a single room.
 */
export function countSingleOccupancy(selections: RoomingSelection[], travelers: number): number {
  const rooms = selections.slice(0, travelers);
  if (travelers === 1) return rooms[0] && rooms[0].roomType !== 'twin' ? 1 : 0;
  return rooms.filter((room) => room.roomType === 'single').length;
}
