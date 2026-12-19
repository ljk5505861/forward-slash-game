// The 4x4 sheets share a foot line and pivot. Alias poses directly to source
// rectangles so repeated holds never duplicate the pixel data.
export const duelCell=176, duelFeet=142;
export function bindDuelSheet(textures,key,hero){
  if(!textures.exists(key))return false;
  const sheet=textures.get?.(key);
  if(sheet?.source?.[0]?.width!==4*duelCell)return false;
  if(sheet.has('idle0'))return true;
  const poses={
    idle:hero?[0,0,0,0,0,0,1,1,1,1,1,1]:[0,0,0,0,1,1,1,1],
    walk:hero?[4,4,4,5,5,5,6,6,6,7,7,7]:[4,4,5,5,6,6,7,7],
    ready:hero?[2,2,3,3]:[2,3,3,8],
    // First frame is the existing combat release, including shielded hits.
    attack:hero?[8,9,10,10,11,11]:[9,10,10,11,11,0],
    fall:[12,13,13,14,15,15],
  };
  if(hero){
    poses.sprint=poses.walk;
    poses.hurt=[12,12,1];
  }
  for(const [clip,frames] of Object.entries(poses)){
    frames.forEach((index,i)=>sheet.add(clip+i,0,index%4*duelCell,Math.floor(index/4)*duelCell,duelCell,duelCell));
  }
  sheet.setFilter(textures.get('cozy-combat').source[0].scaleMode);
  return true;
}
