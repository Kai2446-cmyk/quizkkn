
export interface LevelData {
  id: number;
  answer: string;
  image: string;
}

export enum GameState {
  HOME = 'HOME',
  LEVEL_SELECT = 'LEVEL_SELECT',
  PLAYING = 'PLAYING',
  SUCCESS = 'SUCCESS',
  FINISHED = 'FINISHED'
}
