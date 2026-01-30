export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number){
    const R = 6371; //지구 반지름
    const toRad = (v:number) => (v* Math.PI)/ 180;

    const dLat = toRad(bLat - aLat);
    const dLng = toRad(bLng - aLng);

    const lat1 = toRad(aLat);
    const lat2 = toRad(bLat);

    const x = 
        Math.sin(dLat/2)** 2 + 
        Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2)** 2;

    return 2 * R * Math.asin(Math.sqrt(x));
}