export const metadata = { title: "About this project" };
export default function About() {
  return <main className="wrap page narrow prose"><h1>About this project</h1>
    <p>Ketuk is a portfolio project by <a href="https://www.linkedin.com/in/mvivaldirasyid/">Vivaldi Rasyid</a>. It explores one question: what if finding a client, winning them and delivering the work happened in the same place?</p>
    <h2>What is real</h2><p>The website checker opens real pages. Accounts, teams, tokens, locks, projects and fee splits all work and are stored in a database.</p>
    <h2>What isn’t</h2><p>The businesses are invented. Their websites end in .example, which can never exist, and their phone numbers are placeholders. The checkout takes no money.</p>
    <h2>Where the idea comes from</h2><p>Lead lists of businesses with broken websites already exist, Cluefetch among them. Ketuk has its own name, design and code, and adds teams, shared tokens and projects.</p>
    <h2>Your data</h2><p>Ketuk stores your name, email and a scrambled version of your password, and sets one cookie to keep you signed in. Demo accounts are deleted after about two days.</p>
  </main>;
}
