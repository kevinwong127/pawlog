export const PHOTO_PROMPT = `睇呢張相，判斷係邊一類，並抽出欄位。只回覆 JSON，唔好加任何解釋：
{"type":"poo|receipt|med|vax|foodbag|weight|other","fields":{...},"summary":"一句廣東話講你見到乜"}
各類 fields 格式：
- poo（便便）: {"shape":"一粒粒硬|條狀正常|末端偏軟|稀爛|水狀","color":"啡色|深黑|帶紅|灰白|綠色"}
- receipt（收據/獸醫單/單據）: {"amount":總金額數字,"date":"YYYY-MM-DD 或空","note":"店舖/診所＋項目簡述"}
- med（藥袋/藥盒）: {"name":"藥名","dose":"劑量","morning":true/false,"night":true/false}
- vax（疫苗卡/打針記錄）: {"name":"疫苗名","date":"YYYY-MM-DD 或空"}
- foodbag（糧袋）: {"kg":重量數字}
- weight（體重計/磅顯示）: {"kg":數字}
- other: {}`

export interface PhotoRead {
  type: string
  fields: Record<string, unknown>
  summary: string
}

export function parsePhotoJson(text: string): PhotoRead | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const body = fenced ? fenced[1] : text
  const match = body.match(/\{[\s\S]*\}/)
  if (!match) return null
  try {
    const parsed = JSON.parse(match[0]) as { type?: string; fields?: Record<string, unknown>; summary?: string }
    if (!parsed.type) return null
    return { type: parsed.type, fields: parsed.fields ?? {}, summary: parsed.summary ?? '' }
  } catch {
    return null
  }
}

export function resizeImage(file: Blob, max = 1024, quality = 0.8) {
  return new Promise<string>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      const scale = Math.min(1, max / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const context = canvas.getContext('2d')
      if (!context) {
        reject(new Error('讀唔到張相'))
        return
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', quality).split(',')[1] ?? '')
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('讀唔到張相'))
    }
    image.src = url
  })
}
