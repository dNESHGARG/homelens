type Photo = {url:string;sourceUrl:string;attribution:string;displayAuthorized:true};
type RecordWithPhoto = {source:{publisher:string;recordId:string};photo?:Photo};
type Group = {status:"resolved-reported"|"unresolved";sourceRecordIds:string[]};
/** Use the exact representative source first, then another explicitly resolved
 * member of the same home. Never use a possible duplicate or unrelated photo. */
export function selectAuthorizedPhoto(records:readonly RecordWithPhoto[], representative:string,group?:Group):Photo|undefined{
  const key=(record:RecordWithPhoto)=>JSON.stringify([record.source.publisher,record.source.recordId]);
  const authorized=(record:RecordWithPhoto|undefined)=>record?.photo?.displayAuthorized===true?record.photo:undefined;
  const primary=authorized(records.find(record=>key(record)===representative));
  if(primary)return primary;
  if(group?.status!=="resolved-reported")return undefined;
  for(const id of group.sourceRecordIds){
    const photo=authorized(records.find(record=>key(record)===id));
    if(photo)return photo;
  }
}
