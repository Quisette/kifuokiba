// The icons in use: Material Symbols (Google, Apache-2.0). Add a line to use another.
import today from "@material-symbols/svg-400/rounded/today.svg?raw";
import library_books from "@material-symbols/svg-400/rounded/library_books.svg?raw";
import account_tree from "@material-symbols/svg-400/rounded/account_tree.svg?raw";
import bar_chart from "@material-symbols/svg-400/rounded/bar_chart.svg?raw";
import style from "@material-symbols/svg-400/rounded/style.svg?raw";
import extension from "@material-symbols/svg-400/rounded/extension.svg?raw";
import route from "@material-symbols/svg-400/rounded/route.svg?raw";
import balance from "@material-symbols/svg-400/rounded/balance.svg?raw";
import psychology from "@material-symbols/svg-400/rounded/psychology.svg?raw";
import school from "@material-symbols/svg-400/rounded/school.svg?raw";
import grid_on from "@material-symbols/svg-400/rounded/grid_on.svg?raw";
import auto_stories from "@material-symbols/svg-400/rounded/auto_stories.svg?raw";
import settings from "@material-symbols/svg-400/rounded/settings.svg?raw";
import menu from "@material-symbols/svg-400/rounded/menu.svg?raw";
import keyboard from "@material-symbols/svg-400/rounded/keyboard.svg?raw";
import menu_book from "@material-symbols/svg-400/rounded/menu_book.svg?raw";
import first_page from "@material-symbols/svg-400/rounded/first_page.svg?raw";
import last_page from "@material-symbols/svg-400/rounded/last_page.svg?raw";
import chevron_left from "@material-symbols/svg-400/rounded/chevron_left.svg?raw";
import chevron_right from "@material-symbols/svg-400/rounded/chevron_right.svg?raw";
import stop from "@material-symbols/svg-400/rounded/stop.svg?raw";
import close from "@material-symbols/svg-400/rounded/close.svg?raw";
import edit from "@material-symbols/svg-400/rounded/edit.svg?raw";
import check from "@material-symbols/svg-400/rounded/check.svg?raw";
import arrow_forward from "@material-symbols/svg-400/rounded/arrow_forward.svg?raw";
import search from "@material-symbols/svg-400/rounded/search.svg?raw";
import add from "@material-symbols/svg-400/rounded/add.svg?raw";
import visibility from "@material-symbols/svg-400/rounded/visibility.svg?raw";
import undo from "@material-symbols/svg-400/rounded/undo.svg?raw";
import edit_note from "@material-symbols/svg-400/rounded/edit_note.svg?raw";
import warning from "@material-symbols/svg-400/rounded/warning.svg?raw";
import save from "@material-symbols/svg-400/rounded/save.svg?raw";
import folder_open from "@material-symbols/svg-400/rounded/folder_open.svg?raw";

const raw = { today, library_books, account_tree, bar_chart, style, extension, route, balance, psychology, school, grid_on, auto_stories, settings, menu, keyboard, menu_book, first_page, last_page, chevron_left, chevron_right, stop, close, edit, check, arrow_forward, search, add, visibility, undo, edit_note, warning, save, folder_open };
export type IconName = keyof typeof raw;
/** The path of each icon, in a 960 square. */
export const ICONS = Object.fromEntries(Object.entries(raw).map(([k, svg]) => [k, /\sd="([^"]+)"/.exec(svg)![1]])) as Record<IconName, string>;
