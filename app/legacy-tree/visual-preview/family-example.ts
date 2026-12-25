export type ExamplePerson = {
  id: string;
  name: string;
  label: string;
  x: number;
  generation: number;
  side: "left" | "right" | "center";
  parents?: string[];
};

export const generationShade = (generation: number) => Math.abs(generation) * 5;

// These fictional links describe only the relationships explicitly shown.
export const examplePeople: ExamplePerson[] = [
  { id: "l-great", name: "Rosa Rivera", label: "Great-grandparent", x: -620, generation: 3, side: "left" },
  { id: "r-great", name: "June Morgan", label: "Great-grandparent", x: 620, generation: 3, side: "right" },
  { id: "l-great-aunt", name: "Marta Rivera", label: "Great-aunt", x: -990, generation: 2, side: "left", parents: ["l-great"] },
  { id: "l-g1", name: "Luis Rivera", label: "Grandparent", x: -790, generation: 2, side: "left", parents: ["l-great"] },
  { id: "l-g2", name: "Sofia Rivera", label: "Grandparent", x: -590, generation: 2, side: "left" },
  { id: "l-g3", name: "Leo Cruz", label: "Grandparent", x: -390, generation: 2, side: "left" },
  { id: "l-g4", name: "Clara Cruz", label: "Grandparent", x: -190, generation: 2, side: "left" },
  { id: "r-g1", name: "Eli Morgan", label: "Grandparent", x: 190, generation: 2, side: "right" },
  { id: "r-g2", name: "Mae Morgan", label: "Grandparent", x: 390, generation: 2, side: "right" },
  { id: "r-g3", name: "Noah Lane", label: "Grandparent", x: 590, generation: 2, side: "right", parents: ["r-great"] },
  { id: "r-g4", name: "Ava Lane", label: "Grandparent", x: 790, generation: 2, side: "right" },
  { id: "l-aunt", name: "Isabel Rivera", label: "Aunt", x: -700, generation: 1, side: "left", parents: ["l-g1", "l-g2"] },
  { id: "l-p1", name: "Daniel Rivera", label: "Parent", x: -480, generation: 1, side: "left", parents: ["l-g1", "l-g2"] },
  { id: "l-p2", name: "Elena Cruz", label: "Parent", x: -260, generation: 1, side: "left", parents: ["l-g3", "l-g4"] },
  { id: "r-p1", name: "Taylor Morgan", label: "Parent", x: 260, generation: 1, side: "right", parents: ["r-g1", "r-g2"] },
  { id: "r-p2", name: "Avery Lane", label: "Parent", x: 480, generation: 1, side: "right", parents: ["r-g3", "r-g4"] },
  { id: "r-uncle", name: "Casey Lane", label: "Uncle", x: 700, generation: 1, side: "right", parents: ["r-g3", "r-g4"] },
  { id: "l-cousin", name: "Nina Rivera", label: "Cousin", x: -700, generation: 0, side: "left", parents: ["l-aunt"] },
  { id: "l-sibling", name: "Luca Rivera", label: "Sibling", x: -460, generation: 0, side: "left", parents: ["l-p1", "l-p2"] },
  { id: "owner", name: "Alex Rivera", label: "Tree owner", x: -100, generation: 0, side: "center", parents: ["l-p1", "l-p2"] },
  { id: "partner", name: "Jordan Morgan", label: "Partner", x: 100, generation: 0, side: "center", parents: ["r-p1", "r-p2"] },
  { id: "r-sibling", name: "Quinn Morgan", label: "Sibling", x: 460, generation: 0, side: "right", parents: ["r-p1", "r-p2"] },
  { id: "r-cousin", name: "Robin Lane", label: "Cousin", x: 700, generation: 0, side: "right", parents: ["r-uncle"] },
  { id: "child-1", name: "Morgan Rivera", label: "Child", x: -400, generation: -1, side: "center", parents: ["owner"] },
  { id: "child-2", name: "Sam Rivera", label: "Child", x: -200, generation: -1, side: "center", parents: ["owner"] },
  { id: "child-3", name: "Jamie Rivera", label: "Child", x: 0, generation: -1, side: "center", parents: ["owner"] },
  { id: "child-4", name: "Parker Morgan", label: "Child", x: 200, generation: -1, side: "center", parents: ["partner"] },
  { id: "child-5", name: "Skyler Morgan", label: "Child", x: 400, generation: -1, side: "center", parents: ["partner"] },
];
