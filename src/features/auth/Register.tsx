import React, { useState } from 'react';
import { SubmitButton } from '../../components/ui/Button';
import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { registerUser } from './authService';
import './auth.css';

export default function Register() {
	const [username, setUsername] = useState('');
	const [email, setEmail] = useState('');
	const [firstName, setFirstName] = useState('');
	const [lastName, setLastName] = useState('');
	const [password, setPassword] = useState('');
	const [adultAttested, setAdultAttested] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState('');
	const navigate = useNavigate();
	
	const handleRegister = async (e: React.FormEvent) => {
		e.preventDefault();
		setError('');
		if (submitting) return;
		
		if (!username || !email || !firstName || !lastName || !password) {
			setError('Please fill in all fields.');
			return;
		}
		if (!adultAttested) {
			setError('You must confirm that you are at least 18 to create an account.');
			return;
		}

		try {
			setSubmitting(true);
			await registerUser({ username, email, firstName, lastName, password, adultAttested });
			navigate('/create-profile');
			setUsername('');
			setEmail('');
			setFirstName('');
			setLastName('');
			setPassword('');
		} catch (registerError) {
			setError(registerError instanceof Error ? registerError.message : 'Registration failed.');
		} finally {
			setSubmitting(false);
		}
	}
	return (
		<div className="auth-page">
			<aside className="auth-story">
				<Link className="auth-story__brand" to="/login">
					<span className="auth-story__mark" aria-hidden="true">S</span>
					THE SCENE
				</Link>
				<div className="auth-story__content">
					<p className="auth-story__eyebrow">Good things happen in the room</p>
					<h2 className="auth-story__headline">Make your next move <span>together.</span></h2>
					<p className="auth-story__description">
						Meet the artists, makers, and collaborators who understand the work behind the work.
					</p>
				</div>
				<p className="auth-story__footer">YOUR PEOPLE. YOUR VISION. YOUR SCENE.</p>
			</aside>
			<section className="auth-card" aria-labelledby="register-heading">
				<p className="auth-card__eyebrow">Start your story</p>
				<h1 id="register-heading">Join The Scene</h1>
				<p className="auth-card__intro">Create an account to find your creative community.</p>
				<form className="auth-form" onSubmit={handleRegister}>
					<input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" aria-label="Username" maxLength={30} required autoComplete="username" />
					<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" required autoComplete="email" />
					<input type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" aria-label="First name" maxLength={80} required autoComplete="given-name" />
					<input type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" aria-label="Last name" maxLength={80} required autoComplete="family-name" />
					<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (6+ characters)" aria-label="Password" autoComplete="new-password" minLength={6} required />
					<label className="auth-attestation">
						<input type="checkbox" checked={adultAttested} onChange={(e) => setAdultAttested(e.target.checked)} required />
						<span>
							I confirm that I am at least 18 and agree to the <Link to="/terms">Terms</Link> and <Link to="/privacy">Privacy Policy</Link>.
						</span>
					</label>
					<SubmitButton disabled={submitting}>{submitting ? 'Creating account...' : 'Create account'}</SubmitButton>
					{error ? <p role="alert">{error}</p> : null}
				</form>
				<p className="auth-card__footer">Already part of the community? <Link to="/login">Sign in</Link></p>
			</section>
		</div>
	);
}
