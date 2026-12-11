// Der Export-Bau setzt `@board` auf die index.ts eines Boards.
declare module '@board' {
  const board: import('./board.ts').Board;
  export default board;
}
