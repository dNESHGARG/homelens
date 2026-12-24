type Point={latitude:number;longitude:number};
type SchoolDistance={method:"source-reported";miles:number}|{method:"straight-line";propertyPoint:Point;schoolPoint:Point};
export function schoolDistanceMiles(d:SchoolDistance){
  if(d.method==="source-reported")return d.miles;
  const rad=(v:number)=>v*Math.PI/180;
  const a=d.propertyPoint,b=d.schoolPoint;
  const h=Math.sin(rad(b.latitude-a.latitude)/2)**2+Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(rad(b.longitude-a.longitude)/2)**2;
  return 3958.76*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
