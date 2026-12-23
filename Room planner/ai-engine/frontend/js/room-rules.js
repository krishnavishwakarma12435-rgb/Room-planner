// Room capacities are upper bounds. The editor also checks actual geometry.
export const allowed = {
 'Living Room':['Sofa','Chair','Table','TV Unit','Bookshelf','Cabinet','Plant'],
 Bedroom:['Bed','Wardrobe','Chair','Table','TV Unit','Cabinet','Bookshelf','Plant','Sofa'],
 'Kids Room':['Bed','Wardrobe','Chair','Table','Cabinet','Bookshelf','Plant'],
 'Home Office':['Chair','Table','Bookshelf','Sofa','Cabinet','Plant'],
 'Study Room':['Chair','Table','Bookshelf','Cabinet','Plant'],
 'Dining Room':['Chair','Table','Cabinet','Plant'],
 Kitchen:['Sink','Stove','Fridge','Cabinet','Table','Chair','Plant'],
 Bathroom:['Bath','Sink','Cabinet','Plant'],
 Balcony:['Chair','Table','Plant','Cabinet']
};
export const limit=type=>['Bathroom','Balcony'].includes(type)?6:10;
export function problem(type,names){
 if(!Object.hasOwn(allowed,type))return 'Choose a room type.';
 if(names.length>limit(type))return type+' allows up to '+limit(type)+' items.';
 const bad=names.find(name=>!allowed[type].includes(name));
 if(bad)return bad+' does not belong in '+type+'. Change the item or room.';
 return '';
}
export function fits(b,others,w,d,h){
 const e=0.001;
 return b.min.x>=-w/2-e&&b.max.x<=w/2+e&&b.min.z>=-d/2-e&&b.max.z<=d/2+e&&b.max.y<=h+e&&
 others.every(o=>['x','y','z'].some(k=>b.max[k]<=o.min[k]+e||b.min[k]>=o.max[k]-e));
}
