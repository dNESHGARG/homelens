import test from "node:test";
import assert from "node:assert/strict";
import {attributedLocation,plotLocations,locationLookupUrl} from "../clients/chatgpt/property-location.ts";
const source={publisher:"Fixture",recordId:"a",url:"https://example.org/a"};
test("map uses only valid same-record reported coordinates",()=>{
 const point={latitude:37.8,longitude:-122.2,source};
 assert.equal(attributedLocation(source,point),point);
 assert.equal(attributedLocation(source,{...point,source:{...source,recordId:"b"}}),undefined);
 assert.equal(attributedLocation(source,{...point,source:{...source,url:"https://example.org/b"}}),undefined);
 assert.equal(attributedLocation(source,{...point,latitude:91}),undefined);
 assert.equal(attributedLocation(source),undefined);
});
test("north-up schematic keeps single and multiple points bounded; address links encode unverified lookup",()=>{
 assert.deepEqual(plotLocations([]),[]);
 assert.deepEqual(plotLocations([{latitude:37,longitude:-122}]),[{latitude:37,longitude:-122,x:50,y:50}]);
 const [a,b]=plotLocations([{latitude:37,longitude:-122},{latitude:38,longitude:-121}]);
 assert.ok(a.x<b.x&&a.y>b.y);
 for(const p of [a,b])assert.ok(p.x>=0&&p.x<=100&&p.y>=0&&p.y<=100);
 const link=new URL(locationLookupUrl("1 A & B St","Oakland","CA"));
 assert.equal(link.origin,"https://www.google.com");
 assert.equal(link.searchParams.get("query"),"1 A & B St, Oakland, CA, USA");
});
