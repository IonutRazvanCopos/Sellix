# Sellix — plan de lansare (România)

## Decizii de produs
- Lansare inițială gratuită, fără publicitate plătită, comision sau abonamente.
- Marketplace pentru anunțuri și licitații; persoane fizice și profesioniști.
- Tranzacțiile și plățile se efectuează direct între părți; Sellix nu procesează plăți și nu colectează date bancare.
- Numele propus rămâne Sellix, sub rezerva verificărilor privind marca și domeniul.

## Etape și criterii
1. Securitate: autentificare server-side, acces la conversații doar pentru participanți, minimizarea răspunsurilor, moderare anunțuri, upload validat, configurare externă. Continuare: rate limiting, revocare sesiuni, verificare e-mail, MFA admin, resetare parolă, stocare privată a imaginilor neaprobate, actualizare dependențe, audit.
2. Redesign responsive și accesibil: căutare, categorii, pagini anunț, cont, mesagerie, admin.
3. Licitații: model ofertă + termen UTC, sumă zecimală exactă, increment minim, actualizări atomice, închidere idempotentă, reguli câștigător, istoric, notificări și teste de concurență.
4. Moderare: raportare inclusiv fără cont, confirmare, status și decizie motivată, contestare, suspendări, jurnal fără date inutile; restricții pentru produse ilegale și periculoase.
5. Conformitate: identificarea operatorului, analiza PFA/SRL înainte de lansare publică, obligațiile privind profesioniștii și informarea consumatorilor, GDPR (scopuri, temeiuri, retenție și drepturile persoanelor), cookies, DSA/ANCOM, termeni și avertismente antifraudă.
6. Testare: mediu separat, backup și restaurare, migrații PostgreSQL pe bază goală, teste de permisiuni, upload, licitații, mobil, accesibilitate, performanță și configurare HTTPS.

## Înainte de publicare
Nu se lansează cu date reale până când nu trec criteriile de securitate și conformitate. Gratuitatea nu demonstrează că exploatarea comercială este exceptată de la autorizare. Validarea cu jurist și contabil a statutului operatorului și a obligațiilor aplicabile precede lansarea publică. Verificarea numelui la OSIM/EUIPO înainte de branding definitiv. Termenii nu exclud răspunderea obligatorie.

Referințe legislative:
- GDPR: https://eur-lex.europa.eu/eli/reg/2016/679/oj
- DSA: https://eur-lex.europa.eu/eli/reg/2022/2065/oj
- ANCOM: https://www.ancom.ro/

## Rulare locală
Folosiți o bază PostgreSQL de test, configurați fișierele .env pornind din .env.example și nu comiteți secretele. Instalați dependențele separat pentru frontend și backend. Backend: prisma generate, build, dev. Frontend: npm run build / npm run dev. Istoricul migrațiilor trebuie reconciliat cu schema înainte de o implementare nouă. Nu folosiți codul compilat dist din istoricul repository-ului ca sursă de adevăr.

Fișierele de test și upload-urile existente în istoricul Git public necesită revizuire, inclusiv din perspectiva datelor personale. Regula .gitignore previne adăugarea accidentală de fișiere noi, nu șterge istoricul existent.
