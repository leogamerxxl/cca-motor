// Tipuri minime pentru react-dom/client (pachetul @types/react-dom nu e instalat; doar pagina web îl folosește).
declare module 'react-dom/client' {
	import type {ReactNode} from 'react';
	export function createRoot(el: Element): {render(n: ReactNode): void; unmount(): void};
}
