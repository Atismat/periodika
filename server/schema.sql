CREATE TABLE IF NOT EXISTS users (
 id serial PRIMARY KEY, email text UNIQUE NOT NULL, name text NOT NULL,
 password_hash text NOT NULL, role text NOT NULL DEFAULT 'reader' CHECK(role IN ('reader','admin'))
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash text PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL DEFAULT (now()+interval '12 hours')
);
CREATE TABLE IF NOT EXISTS publications (
 id serial PRIMARY KEY, title text NOT NULL, kind text NOT NULL CHECK(kind IN ('magazine','newspaper')),
 category text NOT NULL, description text NOT NULL, price integer NOT NULL CHECK(price>0),
 active boolean NOT NULL DEFAULT true
);
CREATE TABLE IF NOT EXISTS subscriptions (
 id serial PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id),
 publication_id integer NOT NULL REFERENCES publications(id), address text NOT NULL,
 start_date date NOT NULL, end_date date NOT NULL CHECK(end_date>start_date),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','cancelled')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_subscription ON subscriptions(user_id,publication_id) WHERE status='active';
CREATE INDEX IF NOT EXISTS subscriptions_owner ON subscriptions(user_id);
CREATE TABLE IF NOT EXISTS subscription_events (
 id serial PRIMARY KEY, subscription_id integer NOT NULL REFERENCES subscriptions(id),
 kind text NOT NULL CHECK(kind IN ('created','renewed','cancelled')),
 months integer NOT NULL CHECK(months BETWEEN 0 AND 24),
 unit_price integer NOT NULL CHECK(unit_price>=0), amount integer NOT NULL CHECK(amount>=0),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS commands (
 user_id integer NOT NULL REFERENCES users(id), command_key text NOT NULL,
 fingerprint text NOT NULL, response jsonb NOT NULL,
 PRIMARY KEY(user_id,command_key)
);
