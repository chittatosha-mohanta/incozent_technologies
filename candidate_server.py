"""Loopback-only candidate preview. Use synthetic data."""
import os, json, sqlite3, secrets, hashlib, tempfile, time, re
from http.cookies import SimpleCookie
from http.server import ThreadingHTTPServer
from serve import NoCacheHandler
from pathlib import Path
root=Path(tempfile.mkdtemp(prefix='candidate-'))
db=root/'accounts.db'
with sqlite3.connect(db) as c:
    c.execute("CREATE TABLE users(email TEXT PRIMARY KEY,salt BLOB,digest BLOB,profile TEXT)")
    c.execute("CREATE TABLE sessions(token TEXT PRIMARY KEY,email TEXT,expires REAL)")

CLIENT_ID=os.getenv("GOOGLE_CLIENT_ID","")

class Handler(NoCacheHandler):
    def reply(self,status,value,cookie=None):
        self.send_response(status)
        if cookie is not None:
            self.send_header('Set-Cookie','candidate='+cookie+'; Path=/candidate/; HttpOnly; SameSite=Strict; Max-Age='+('28800' if cookie else '0'))
        self.send_header('Content-Type','application/json')
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(json.dumps(value).encode())

    def do_POST(self):
        if not self.path.startswith('/candidate/'):
            return super().do_POST()
        if self.headers.get('Origin')!='http://127.0.0.1:8197' or self.headers.get('Host')!='127.0.0.1:8197' or self.headers.get_content_type()!='application/json':
            return self.reply(403,{'error':'Invalid preview origin'})
        try:
            size=int(self.headers.get('Content-Length',0))
            if not 0<size<=10000000: raise ValueError
            body=json.loads(self.rfile.read(size))
            if not isinstance(body,dict):raise ValueError
            cookie=SimpleCookie(self.headers.get('Cookie','')).get('candidate')
            token=cookie.value if cookie else ''
            action=self.path[11:]
            with sqlite3.connect(db) as c:
                c.execute('DELETE FROM sessions WHERE expires<?',(time.time(),))
                row=c.execute('SELECT email FROM sessions WHERE token=?',(token,)).fetchone()
                if action=='logout':
                    c.execute('DELETE FROM sessions WHERE token=?',(token,))
                    c.commit()
                    return self.reply(200,{},'')
                if action=='google':
                    if not CLIENT_ID:
                        return self.reply(503,{'error':'Google sign-in is not configured.'})
                    from google.oauth2 import id_token
                    from google.auth.transport.requests import Request
                    from google.auth.exceptions import GoogleAuthError
                    try:
                        claims=id_token.verify_oauth2_token(body['credential'],Request(),CLIENT_ID)
                    except (ValueError,GoogleAuthError):
                        return self.reply(401,{'error':'Google verification failed.'})
                    if claims.get('email_verified') is not True:
                        return self.reply(401,{'error':'A verified Google email is required.'})
                    email=claims['email'].lower()
                    subject=claims['sub']
                    c.execute('CREATE TABLE IF NOT EXISTS google_accounts(subject TEXT PRIMARY KEY,email TEXT UNIQUE)')
                    account=c.execute('SELECT email FROM google_accounts WHERE subject=?',(subject,)).fetchone()
                    if account:
                        email=account[0]
                    elif c.execute('SELECT 1 FROM users WHERE email=?',(email,)).fetchone():
                        return self.reply(409,{'error':'This email already has an account. Use your original login method.'})
                    else:
                        c.execute('INSERT INTO google_accounts VALUES(?,?)',(subject,email))
                        c.execute("INSERT INTO users VALUES(?,?,?,'{}')",(email,secrets.token_bytes(16),secrets.token_bytes(32)))
                    token=secrets.token_urlsafe(32)
                    c.execute('INSERT INTO sessions VALUES(?,?,?)',(token,email,time.time()+28800))
                elif action in ('login','register'):
                    email=body['email'].strip().lower()
                    pwd=body['password']
                    if not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',email) or not 12<=len(pwd)<=128:raise ValueError
                    old=c.execute('SELECT salt,digest FROM users WHERE email=?',(email,)).fetchone()
                    salt=old[0] if old else secrets.token_bytes(16)
                    digest=hashlib.pbkdf2_hmac('sha256',pwd.encode(),salt,600000)
                    if action=='register' and not old:
                        c.execute("INSERT INTO users VALUES(?,?,?,'{}')",(email,salt,digest))
                    elif action!='login' or not old or not secrets.compare_digest(old[1],digest):
                        return self.reply(401,{'error':'Check your credentials or switch between login and registration.'})
                    token=secrets.token_urlsafe(32)
                    c.execute('INSERT INTO sessions VALUES(?,?,?)',(token,email,time.time()+28800))
                elif not row:
                    return self.reply(200,{'googleClientId':CLIENT_ID}) if action=='me' else self.reply(401,{'error':'Log in again.'})
                else:
                    email=row[0]
                    if action=='save':
                        c.execute('UPDATE users SET profile=? WHERE email=?',(json.dumps(body),email))
                        c.commit()
                        return self.reply(200,{'saved':True})
                    if action=='delete':
                        if c.execute("SELECT 1 FROM sqlite_master WHERE name='google_accounts'").fetchone():
                            c.execute('DELETE FROM google_accounts WHERE email=?',(email,))
                        c.execute('DELETE FROM users WHERE email=?',(email,))
                        c.execute('DELETE FROM sessions WHERE email=?',(email,))
                        c.commit()
                        return self.reply(200,{},'')
                    if action!='me':raise ValueError
                profile=json.loads(c.execute('SELECT profile FROM users WHERE email=?',(email,)).fetchone()[0])
                c.commit()
                self.reply(200,dict(email=email,profile=profile),token if action!='me' else None)
        except (ValueError,KeyError,TypeError,AttributeError):
            self.reply(400,{'error':'Check the email, password length and file sizes.'})
if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',8197),Handler)
    server.database=root/'submissions.db'
    server.serve_forever()
