export const GRAY_BG_HEX = '#f7f7f7' as const;

export type LogoVariant = '로고있음' | '로고없음' | '그레이';

export type SizeSpec = {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly bgKind: 'image' | 'color';
  readonly logoVariant: LogoVariant;
  readonly grayHex?: string;
};

export const SIZE_SPECS = [
  { id: '1000x1000-no-logo',   width: 1000, height: 1000, bgKind: 'image', logoVariant: '로고없음' },
  { id: '1000x1000-with-logo', width: 1000, height: 1000, bgKind: 'image', logoVariant: '로고있음' },
  { id: '1000x1000-gray',      width: 1000, height: 1000, bgKind: 'color', logoVariant: '그레이',   grayHex: GRAY_BG_HEX },
  { id: '700x700-with-logo',   width: 700,  height: 700,  bgKind: 'image', logoVariant: '로고있음' },
  { id: '700x700-no-logo',     width: 700,  height: 700,  bgKind: 'image', logoVariant: '로고없음' },
  { id: '550x550-with-logo',   width: 550,  height: 550,  bgKind: 'image', logoVariant: '로고있음' },
  { id: '550x550-no-logo',     width: 550,  height: 550,  bgKind: 'image', logoVariant: '로고없음' },
  { id: '686x412-with-logo',   width: 686,  height: 412,  bgKind: 'image', logoVariant: '로고있음' },
  { id: '640x320-with-logo',   width: 640,  height: 320,  bgKind: 'image', logoVariant: '로고있음' },
  { id: '640x320-no-logo',     width: 640,  height: 320,  bgKind: 'image', logoVariant: '로고없음' },
] as const satisfies readonly SizeSpec[];

export type SizeSpecId = (typeof SIZE_SPECS)[number]['id'];

export const SIZE_SPEC_BY_ID: Readonly<Record<SizeSpecId, SizeSpec>> = Object.freeze(
  Object.fromEntries(SIZE_SPECS.map((s) => [s.id, s])) as Record<SizeSpecId, SizeSpec>,
);
