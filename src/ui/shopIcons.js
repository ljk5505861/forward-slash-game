import { SHOP_ITEMS, LEGACY_SHOP_ITEMS } from '../config/shopItems.js';

// Row-major 96px cells shared by offers and inventory.
const GOODS = [...SHOP_ITEMS, ...LEGACY_SHOP_ITEMS].map(item => item.id);

export function drawShopIcon(scene,x,y,id,size=72) {
  return scene.add.image(x,y,'shop-goods',GOODS.indexOf(id)).setDisplaySize(size,size);
}
