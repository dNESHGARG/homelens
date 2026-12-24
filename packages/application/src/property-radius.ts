/** A user-selected property radius is distinct from a discovery scope or commute.
 * The structured form is preferred; a narrow legacy label supports saved briefs. */
export type PropertyRadius = {
  anchor: string;
  distance: number;
  unit: "mi" | "km";
  method: "straight-line";
};
type Criterion = {field:string;userText:string;target:string;radius?:PropertyRadius};
const normalize=(s:string)=>s.trim().replace(/\s+/g," ").toLowerCase();
export function propertyRadius(c:Criterion):PropertyRadius|undefined {
  if(c.field!=="qualitative")return;
  if(c.radius)return c.radius;
  const match=/^(?:within|at most|no more than|not more than)\s+(\d+(?:\.\d+)?)\s*(mi|miles?|km|kilometers?)\s+(?:of|from)\s+([\p{L}][\p{L} .’'-]*(?:,\s*[A-Za-z]{2})?)$/iu.exec(c.userText.trim());
  if(!match)return;
  const [,amount,unit,anchor]=match;
  if(!amount||!unit||!anchor||!Number.isFinite(Number(amount))||Number(amount)<=0)return;
  // Don't reinterpret a compound, commute, or differently specified target.
  if(/\b(?:and|or|driving|walking|commute)\b/i.test(anchor))return;
  if(normalize(c.target)!==normalize(c.userText)&&normalize(c.target)!==normalize(anchor))return;
  return {anchor:anchor.trim(),distance:Number(amount),unit:unit.toLowerCase().startsWith("mi")?"mi":"km",method:"straight-line"};
}
