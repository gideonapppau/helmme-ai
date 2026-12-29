import { Logo } from "./logo";

const ART = {
  hug: <div className="art"><img className="hug" src="/3d/hug.webp" width={1100} height={1100} alt="" /></div>,
  hole: <div className="art b"><img className="hole" src="/3d/hole-wide.webp" width={3000} height={1029} alt="" /></div>,
};
/** The pages before you're in: words on the left, the squirrel on the right. */
export function Door({ title, say, art, children }: { title: string; say?: string; art: keyof typeof ART; children: React.ReactNode }) {
  return (
    <div className="door">
      <div><Logo /><main id="main"><h1>{title}</h1>{say && <p>{say}</p>}{children}</main></div>
      {ART[art]}
    </div>
  );
}
