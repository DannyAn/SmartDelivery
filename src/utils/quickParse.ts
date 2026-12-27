import type { Member, Product } from '../types';

const CN_NUM: Record<string, number> = {
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
};

export interface ParsedQuickOrder {
  raw: string;
  matchedMember?: Member;
  phone?: string;
  guessedName?: string;
  guessedAddress?: string;
  product: Product;
  quantity: number;
  confidence: 'member' | 'new_caller' | 'partial';
}

/**
 * 本地确定性微信/来电一句话识别器（零延迟、离线可用、无外部 API 依赖）
 * 示例：
 *   "张敏 来2桶山泉水"
 *   "13808012345 4桶弱碱"
 *   "星辰互娱 送六桶纯净水"
 *   "13912345678 王先生 天府二街88号302 来两桶山泉水"
 */
export function parseQuickOrderText(
  input: string,
  members: Member[],
  products: Product[]
): ParsedQuickOrder | null {
  const text = input.trim();
  if (!text) return null;

  const barrels = products.filter((p) => p.isBarrel);
  const fallbackProduct = barrels[0] || products[0];

  // 1. Extract 11-digit phone number
  const phoneMatch = text.match(/1[3-9]\d{9}/);
  const phone = phoneMatch ? phoneMatch[0] : undefined;

  // 2. Match existing member by phone, full name, company keyword, or phone last 4 digits
  let matchedMember: Member | undefined;
  if (phone) {
    matchedMember = members.find((m) => m.phone === phone);
  }
  if (!matchedMember) {
    matchedMember = members.find(
      (m) =>
        (m.name && text.includes(m.name)) ||
        (m.companyName && text.includes(m.companyName.slice(0, 4)))
    );
  }
  if (!matchedMember) {
    const tail4 = text.match(/(?:^|\D)(\d{4})(?:\D|$)/);
    if (tail4 && !text.includes(`${tail4[1]}桶`) && !text.includes(`${tail4[1]}号`)) {
      matchedMember = members.find((m) => m.phone.endsWith(tail4[1]));
    }
  }

  // 3. Extract quantity (Arabic or Chinese numerals before 桶/瓶/件)
  let quantity = matchedMember?.type === 'corporate' ? 4 : 2;
  const qtyAr = text.match(/(\d{1,2})\s*(?:桶|瓶|件|个)/);
  const qtyCn = text.match(/([一二两三四五六七八九十])\s*(?:桶|瓶|件|个)/);
  if (qtyAr) {
    quantity = Math.max(1, Math.min(99, Number(qtyAr[1])));
  } else if (qtyCn) {
    quantity = CN_NUM[qtyCn[1]] || quantity;
  }

  // 4. Match product keyword
  let product =
    (matchedMember && products.find((p) => p.id === matchedMember!.preferredProductId)) ||
    fallbackProduct;
  if (/弱碱|矿泉/.test(text)) {
    product = products.find((p) => p.category === 'alkaline' || p.name.includes('弱碱')) || product;
  } else if (/纯净/.test(text)) {
    product = products.find((p) => p.category === 'purified' || p.name.includes('纯净')) || product;
  } else if (/山泉/.test(text)) {
    product = products.find((p) => p.category === 'spring' || p.name.includes('山泉')) || product;
  }

  // 5. For unknown callers, extract simple name & address tokens
  let guessedName: string | undefined;
  let guessedAddress: string | undefined;
  if (!matchedMember && phone) {
    const cleaned = text
      .replace(phone, ' ')
      .replace(/(\d{1,2}|[一二两三四五六七八九十])\s*(?:桶|瓶|件|个).*/, ' ')
      .replace(/(?:麻烦|帮我|过来|给我|送|来|订|要|叫|急送)/g, ' ')
      .replace(/[，,。！!；;：:]/g, ' ')
      .trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    const addrIdx = parts.findIndex((p) => /\d|号|栋|室|楼|层|园|街|路|苑|单元/.test(p));
    if (addrIdx >= 0) {
      guessedAddress = parts.slice(addrIdx).join(' ');
      guessedName = parts.slice(0, addrIdx).join(' ') || '来电新客户';
    } else if (parts.length > 0) {
      guessedName = parts[0];
    }
  }

  return {
    raw: text,
    matchedMember,
    phone: matchedMember?.phone || phone,
    guessedName,
    guessedAddress,
    product,
    quantity,
    confidence: matchedMember ? 'member' : phone && guessedAddress ? 'new_caller' : 'partial',
  };
}
