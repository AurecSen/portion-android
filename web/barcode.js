// Read a straight EAN-13 or UPC-A from multiple horizontal and vertical scanlines.
function decodeRuns(r){
 const L=['3211','2221','2122','1411','1132','1231','1114','1312','1213','3112'],parity=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
 for(let start=0;start<=r.length-59;start+=2){
  const g=r.slice(start,start+59),unit=g.reduce((a,b)=>a+b,0)/95;
  if(unit<.85||[0,1,2,27,28,29,30,31,56,57,58].some(i=>Math.abs(g[i]-unit)>unit*.85))continue;
  let left='',digits='';
  for(let i=0;i<12;i++){
   const j=i<6?3+i*4:32+(i-6)*4,group=g.slice(j,j+4),u=group.reduce((a,b)=>a+b,0)/7;
   if(Math.abs(u-unit)>unit*.42)break;
   const key=group.map(w=>Math.round(w/u)).join(''),d=L.indexOf(key),rev=L.indexOf([...key].reverse().join(''));
   if(d<0&&(i>=6||rev<0))break;
   if(i<6)left+=d<0?'G':'L';
   digits+=d>=0?d:rev;
  }
  if(digits.length!==12||!parity.includes(left))continue;
  const code=parity.indexOf(left)+digits;
  if([...code].reduce((n,c,i)=>n+(i%2?3:1)*Number(c),0)%10===0)return code
 }
 return ''
}
function readUPC(image){
 const counts={};
 for(const rotate of [false,true]){
  const c=document.createElement('canvas');c.width=rotate?image.height:image.width;c.height=rotate?image.width:image.height;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  if(rotate){ctx.translate(c.width,0);ctx.rotate(Math.PI/2)}
  ctx.drawImage(image,0,0);
  for(let y=.1;y<.95;y+=.025){
   const d=ctx.getImageData(0,c.height*y,c.width,1).data;
   for(const threshold of [110,160,70]){
    let black=false,w=0,r=[];
    for(let i=0;i<d.length;i+=4){
     const b=d[i+1]<threshold;
     if(b===black)w++;else{if(black||r.length)r.push(w);w=1;black=b}
    }
    if(black)r.push(w);
    if(r.length<59)continue;
    const code=decodeRuns(r)||decodeRuns(r.reverse());if(code){counts[code]=(counts[code]||0)+1;if(counts[code]>=3)return code;break}
   }
  }
 }
 return ''
}
if(typeof module!=='undefined')module.exports=decodeRuns;
