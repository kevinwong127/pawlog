/** Public clinic names and addresses checked against the clinic sites and the AFCD vet clinic list. */
export interface Clinic {
  name: string
  place: string
  address: string
}

export const CLINICS: Clinic[] = [
  { name: '灣仔動物醫院', place: '灣仔', address: '灣仔交加里7號永成大廈地下及地庫' },
  { name: '皇后大道東獸醫診所', place: '灣仔', address: '灣仔日街2號地下' },
  { name: 'The Pet Vet', place: '灣仔', address: '灣仔盧押道5號1樓' },
  { name: '香港愛護動物協會', place: '灣仔', address: '灣仔運盛街5號' },
  { name: '動物王國醫院', place: '銅鑼灣', address: '銅鑼灣威菲路道25至27號佳景大廈2至3號舖' },
  { name: '銅鑼灣動物醫院', place: '銅鑼灣', address: '銅鑼灣威非路道29號地下' },
  { name: '中央動物醫院', place: '銅鑼灣', address: '銅鑼灣興發街68H號美城花園大廈地下' },
  { name: '康迪亞獸醫', place: '跑馬地', address: '跑馬地藍塘道5至7號低座地下及一樓' },
  { name: '跑馬地獸醫診所及醫院', place: '跑馬地', address: '跑馬地昌明街4至6號地舖' },
  { name: '順心動物診所', place: '跑馬地', address: '跑馬地源遠街8號寶成樓地舖' },
  { name: '快活谷獸醫中心', place: '跑馬地', address: '跑馬地源遠街15號地下' },
  { name: '大坑動物診所', place: '大坑', address: '大坑浣紗街1至5號浣紗閣地下2號舖' },
  { name: 'Pets Central 北角急症醫院', place: '北角', address: '北角渣華道70號仁和大廈地下及1樓' },
  { name: '北角動物醫院', place: '北角', address: '北角清華街1至3號UG層' },
  { name: '東區動物醫院', place: '筲箕灣', address: '筲箕灣筲箕灣道256號地下' },
  { name: '天心寵物醫院', place: '尖沙咀', address: '尖沙咀山林道34號地舖' },
  { name: '麥花臣動物診所', place: '旺角', address: '旺角洗衣街26號興業樓地下' },
  { name: '勝利動物醫院', place: '旺角', address: '旺角窩打老道71B號松園大廈1樓B座' },
]

export function clinicsIn(question: string) {
  const places = [...new Set(CLINICS.map((clinic) => clinic.place))]
  const place = places.find((name) => question.includes(name))
  if (!place) return { place: '', clinics: [] as Clinic[] }
  return { place, clinics: CLINICS.filter((clinic) => clinic.place === place) }
}
