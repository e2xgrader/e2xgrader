const COLOR_PALETTE: string[] = [
  '#EF5350',
  '#F06292',
  '#BA68C8',
  '#7E57C2',
  '#5C6BC0',
  '#42A5F5',
  '#81D4FA',
  '#4DD0E1',
  '#4DB6AC',
  '#66BB6A',
  '#9CCC65',
  '#D4E157',
  '#FFEE58',
  '#FFCA28',
  '#FFA726',
  '#FF7043'
];

const HEX_COLOR_REGEX = /^#[0-9A-F]{6}$/i;
const HEX_COLOR_SPLIT_REGEX = /^#([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i;
const PERCEIVED_COLOR_RED_FACTOR = 0.2126;
const PERCEIVED_COLOR_GREEN_FACTOR = 0.7152;
const PERCEIVED_COLOR_BLUE_FACTOR = 0.0722;

export class TaskColorService {
  private static _instance: TaskColorService;
  private colorIndex: number = -1;

  private constructor() {}

  static getInstance(): TaskColorService {
    if (!this._instance) {
      this._instance = new TaskColorService();
    }
    return this._instance;
  }

  private getNextIndex(): number {
    this.colorIndex++;
    if (this.colorIndex >= COLOR_PALETTE.length) {
      this.colorIndex = 0;
    }
    return this.colorIndex;
  }

  getNextColor(): string {
    return COLOR_PALETTE[this.getNextIndex()];
  }

  public static isHexColor(color: string): boolean {
    return HEX_COLOR_REGEX.test(color);
  }

  public static isLightContrast(bgColor: string): boolean {
    if (!TaskColorService.isHexColor(bgColor)) {
      return true;
    } //if the color is not valid the background will be white
    const [match, r, g, b] = bgColor.match(HEX_COLOR_SPLIT_REGEX) ?? [];
    if (!match) {
      console.warn('hex color could not be read!');
    }
    return (
      PERCEIVED_COLOR_RED_FACTOR * Number('0x' + r) +
        PERCEIVED_COLOR_GREEN_FACTOR * Number('0x' + g) +
        PERCEIVED_COLOR_BLUE_FACTOR * Number('0x' + b) >=
      128
    );
  }
}
