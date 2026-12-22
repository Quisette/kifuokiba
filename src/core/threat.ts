// "What does the opponent threaten?": the same position with the other side to move.
import { Color, PieceType, Position, Square } from "tsshogi";

/**
 * The position after the side to move passes, or null when passing isn't
 * possible: the side to move is in check (its king would be taken).
 */
export function passedPosition(sfen: string): string | null {
  const pos = Position.newBySFEN(sfen);
  if (!pos || pos.checked) return null;
  pos.setColor(pos.color === Color.BLACK ? Color.WHITE : Color.BLACK);
  return pos.sfen;
}

function hasLegalMove(pos: Position): boolean {
  const sources: (Square | PieceType)[] = Square.all.filter((s) => pos.board.at(s)?.color === pos.color);
  pos.hand(pos.color).forEach((type, n) => n && sources.push(type));
  return sources.some((from) =>
    Square.all.some((to) => {
      const m = pos.createMove(from, to);
      return !!m && (pos.isValidMove(m) || pos.isValidMove(m.withPromote()));
    }),
  );
}

/**
 * Whether a line an engine gives as a mate really ends in one: every move legal,
 * the attacker (to move first) always giving check, and no legal move left at the
 * end. That each defence loses is the engine's word; this catches lines that were
 * cut short or belong to another position.
 */
export function endsInMate(sfen: string, line: string[]): boolean {
  const pos = Position.newBySFEN(sfen);
  if (!pos || line.length % 2 === 0) return false;
  for (const [i, usi] of line.entries()) {
    const m = pos.createMoveByUSI(usi);
    if (!m || !pos.isValidMove(m) || !pos.doMove(m)) return false;
    if (i % 2 === 0 && !pos.checked) return false;
  }
  return !hasLegalMove(pos);
}
