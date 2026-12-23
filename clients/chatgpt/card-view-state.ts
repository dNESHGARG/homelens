/** UI-only snapshot. Identity, not scroll offset, survives a saved-data revision. */
export type CardViewState = {
  propertyId: string;
  gallery: string;
  detailsOpen: boolean;
  schoolsOpen: boolean;
  mapOpen: boolean;
};
export function selectGalleryCard(ids: readonly string[], gallery: string, previous: readonly CardViewState[]): number {
  const candidates=previous.filter(p=>ids.includes(p.propertyId));
  // A property whose section changes must keep its active detail/map view.
  const selected=candidates.find(p=>p.schoolsOpen&&p.detailsOpen)??candidates.find(p=>p.mapOpen)??candidates.find(p=>p.detailsOpen)??candidates.find(p=>p.gallery===gallery)??candidates[0];
  return selected?ids.indexOf(selected.propertyId):0;
}
