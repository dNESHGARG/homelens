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

/** Distance from a card's leading edge to the CSS snap viewport. */
export function galleryCardDelta(cardLeft:number,viewportLeft:number,inset:number):number {
  return cardLeft-viewportLeft-inset;
}
export function galleryCardIndex(cardLefts:readonly number[],viewportLeft:number,inset:number):number {
  return cardLefts.reduce((best,left,i)=>Math.abs(galleryCardDelta(left,viewportLeft,inset))<
    Math.abs(galleryCardDelta(cardLefts[best]!,viewportLeft,inset))?i:best,0);
}
