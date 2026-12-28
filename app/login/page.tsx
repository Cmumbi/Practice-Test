import { signIn } from '../actions';

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <section>
      <h1>Project Tracker</h1>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <form action={signIn}>
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" minLength={8} required />
        <button name="mode" value="login">Log in</button>
        <button name="mode" value="register">Register</button>
      </form>
    </section>
  );
}
