import {loadFont} from '@remotion/fonts';
import {staticFile} from 'remotion';

// Paleta: fundal „tablă de lumină”, accente pe sens fizic.
export const C = {
	fundal: '#0b0d12',
	grila: 'rgba(120, 170, 255, 0.055)',
	grilaMare: 'rgba(120, 170, 255, 0.11)',
	text: '#e8eef8',
	textSlab: '#8a96ab',
	cyan: '#38e8ff', // electric (Volt, curent, tensiune)
	amber: '#ffb52e', // mecanic / forță
	magenta: '#ff3d9a', // pierderi / căldură
	verde: '#3dff9b', // energie / recuperare
	rosu: '#ff4d4d',
	alb: '#f4f8ff',
	gri: '#5d6880',
	caroserie: '#131926',
	cupru: '#e8925a', // conductoare de cupru (cabluri, bare)
};

export const FONT_TEXT = 'Inter, "DejaVu Sans", sans-serif';
export const FONT_MATH = 'KaTeX_Math, "Latin Modern Math", serif';
export const FONT_MAIN = 'KaTeX_Main, "Latin Modern Roman", serif';

const LATIN =
	'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD';
const LATIN_EXT =
	'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF';

let incarcat = false;
export const incarcaFonturi = () => {
	if (incarcat) return;
	incarcat = true;
	for (const w of ['400', '600', '800']) {
		loadFont({family: 'Inter', url: staticFile(`fonts/inter-latin-${w}-normal.woff2`), weight: w, unicodeRange: LATIN});
		loadFont({family: 'Inter', url: staticFile(`fonts/inter-latin-ext-${w}-normal.woff2`), weight: w, unicodeRange: LATIN_EXT});
	}
	loadFont({family: 'KaTeX_Main', url: staticFile('fonts/KaTeX_Main-Regular.woff2'), weight: '400'});
	loadFont({family: 'KaTeX_Main', url: staticFile('fonts/KaTeX_Main-Bold.woff2'), weight: '700'});
	loadFont({family: 'KaTeX_Math', url: staticFile('fonts/KaTeX_Math-Italic.woff2'), weight: '400'});
	loadFont({family: 'KaTeX_Math', url: staticFile('fonts/KaTeX_Math-BoldItalic.woff2'), weight: '700'});
	loadFont({family: 'KaTeX_Size1', url: staticFile('fonts/KaTeX_Size1-Regular.woff2'), weight: '400'});
	loadFont({family: 'KaTeX_Size2', url: staticFile('fonts/KaTeX_Size2-Regular.woff2'), weight: '400'});
};
