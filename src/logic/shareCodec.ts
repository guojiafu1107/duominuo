import { DOMINO_SPACING } from '../utils/constants';

/**
 * 分享码编解码
 * 简化版：使用 base64 + JSON 压缩
 */
export class ShareCodec {
  static encode(entities: { x: number; y: number; angle: number; type: string }[]): string {
    // 精简数据
    const simplified = entities.map((e, i) => ({
      x: Math.round(e.x),
      y: Math.round(e.y),
      a: Math.round(e.angle * 100) / 100,
      t: e.type.charAt(0), // n/g/b/o/t
    }));
    const json = JSON.stringify(simplified);
    // Base64 编码并做 URL 安全处理
    const encoded = btoa(unescape(encodeURIComponent(json)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=/g, '');
    return `v1_${encoded}`;
  }

  static decode(code: string): { x: number; y: number; angle: number; type: string }[] | null {
    try {
      // 处理版本前缀
      let encoded = code;
      if (encoded.startsWith('v1_')) {
        encoded = encoded.slice(3);
      }

      // URL 安全还原
      encoded = encoded.replace(/-/g, '+').replace(/_/g, '/');
      // 补齐 padding
      while (encoded.length % 4) encoded += '=';

      const json = decodeURIComponent(escape(atob(encoded)));
      const raw = JSON.parse(json);
      if (!Array.isArray(raw)) return null;

      const typeMap: Record<string, string> = {
        n: 'normal',
        g: 'giant',
        b: 'bouncy',
        o: 'bomb',
        t: 'teleport',
      };

      return raw.map((item: any) => ({
        x: item.x,
        y: item.y,
        angle: item.a ?? 0,
        type: typeMap[item.t] ?? 'normal',
      }));
    } catch {
      return null;
    }
  }

  /** 从 URL 参数读取分享码 */
  static loadFromUrl(): string | null {
    const params = new URLSearchParams(window.location.search);
    return params.get('share');
  }

  /** 生成可分享的 URL */
  static generateShareUrl(code: string): string {
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('share', code);
    return url.toString();
  }
}
