import { Covered_By_Your_Grace, Nanum_Pen_Script, Reenie_Beanie } from "next/font/google";

// Three teachers' handwriting, shared by the canvas story and the paper pages.
export const biro = Reenie_Beanie({ weight: "400", subsets: ["latin"], preload: false });
export const marker = Covered_By_Your_Grace({ weight: "400", subsets: ["latin"], preload: false });
export const pen = Nanum_Pen_Script({ weight: "400", preload: false });
