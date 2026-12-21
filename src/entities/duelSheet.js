// The illustrated sheets share a foot line and pivot. Alias poses directly to source
// rectangles so repeated holds never duplicate the pixel data.
export const actorScale=.9;
export const duelCell=176, duelFeet=142;
export function bindDuelSheet(textures,key,hero){
  if(!textures.exists(key))return false;
  const cols=hero?6:4;
  const sheet=textures.get?.(key);
  if(sheet?.source?.[0]?.width!==cols*duelCell)return false;
  if(sheet.has('idle0'))return true;
  const poses={
    idle:hero?[0,0,0,0,0,0,1,1,1,1,1,1]:[0,0,0,0,1,1,1,1],
    walk:Array.from({length:12},(_,i)=>16+i),
    approach:Array.from({length:12},(_,i)=>(hero?30:28)+i),
    ready:hero?[2,2,3,3]:[2,3,3,8],
    // First frame is the existing combat release, including shielded hits.
    attack:hero?[8,9,10,8,11,4]:[9,10,10,11,11,0],
    fall:[12,13,13,14,15,15],
  };
  if(hero){
    poses.sprint=poses.walk;
    poses.raise=Array.from({length:12},(_,i)=>42+i);
    poses.guard=[5,6];
    poses.hurt=[28,28,5];
  }
  for(const [clip,frames] of Object.entries(poses)){
    frames.forEach((index,i)=>{
      // The last pose of each warrior half-stride sits one pixel above its neighbours.
      const offset=!hero && (clip==='walk'||clip==='approach') && i%6===5 ? 1 : 0;
      sheet.add(clip+i,0,index%cols*duelCell,Math.floor(index/cols)*duelCell-offset,duelCell,duelCell);
    });
  }
  sheet.setFilter(0);
  return true;
}
