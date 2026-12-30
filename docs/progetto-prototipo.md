# App guardaroba: progetto

25 dic 2026

L’app conosce i vestiti del guardaroba, propone outfit armoniosi e dà a ciascuno un voto in stelle. È un progetto privato, per una sola persona, da usare sul telefono. Il primo prototipo è pronto e va provato con i capi veri.

## Decisioni prese

| Punto | Decisione |
| --- | --- |
| Chi la usa | Una sola persona, uso privato |
| Dispositivo | Telefono |
| Guardaroba | Circa 40–50 capi |
| Foto | Una per ogni vestito, con il capo appoggiato |
| Lettura delle foto | La fa Claude, dall’app o in chat, una volta sola per capo |
| Abbinamenti | Li trovano regole di armonia, senza intelligenza artificiale esterna a pagamento |
| Classifica | Ogni outfit riceve un voto in stelle |
| Disponibilità dei capi | Rimandata a una fase futura |

## Scelte del prototipo

La forma dell’app è confermata. Le altre scelte sono adottate per iniziare e si possono cambiare dopo le prove.

| Punto | Proposta | Perché |
| --- | --- | --- |
| Cosa si indica prima di un outfit | Occasione e stagione | Evita proposte fuori luogo |
| Quanti outfit alla volta | Tre | Danno scelta senza confondere |
| Outfit che piacciono | Si salvano nei preferiti | Si ritrovano subito |
| Dove stanno foto e dati | In uno spazio online privato | Non si perdono cambiando telefono |
| Dati dal web | Fuori dal prototipo | Si aggiungono solo se le regole non bastano |
| Forma dell’app | Artefatto Claude, da aprire sul telefono con il proprio account | Non serve passare da uno store |
| Punti, soglie e definizioni delle regole | Quelli scritti più avanti | Si correggono con le prove |

## Come si usa

1. Si fotografa ogni capo appoggiato, su sfondo neutro e con luce naturale.
2. Nella schermata Guardaroba si caricano le foto, anche più di una insieme.
3. Claude legge ogni foto e compila la scheda. La lettura usa il piano Claude della persona.
4. La persona controlla e conferma ogni scheda. Solo i capi confermati entrano negli outfit.
5. Nella schermata Outfit si scelgono occasione e stagione, e si ricevono tre proposte con le stelle.

La scheda si può anche compilare a mano, con o senza foto. In alternativa si mandano le foto a Claude in chat.

## Scheda di un capo

La scheda contiene solo i dati che servono per abbinare il capo. Ogni dato si può correggere nell’app.

| Dato | Valori possibili | Obbligatorio |
| --- | --- | --- |
| Foto | Un’immagine del capo | Sì |
| Nome | Testo libero, ad esempio “camicia di lino azzurra” | No |
| Categoria | Sopra, sotto, capo intero, strato esterno, scarpe, accessorio | Sì |
| Colore principale | Un colore dell’elenco qui sotto | Sì |
| Colore secondario | Un colore dell’elenco qui sotto | No |
| Fantasia | Tinta unita, righe, quadri, stampa | Sì |
| Stile | Casual, elegante, sportivo; anche più di uno | Sì |
| Stagione | Calda, fredda, mezza stagione; anche più di una | Sì |

I colori sono divisi in due gruppi:

- **Neutri**, che stanno con tutto: bianco, nero, grigio, beige, marrone, blu scuro.
- **Colori**, in questo ordine circolare: rosso, arancione, giallo, verde, azzurro, viola, rosa, e di nuovo rosso.

Due colori sono **vicini** se sono uno accanto all’altro nell’ordine, come verde e azzurro. In tutti gli altri casi sono in **contrasto**, come rosso e verde.

## Come nasce un outfit

### Cosa contiene

- **Base:** sopra, sotto e scarpe, oppure capo intero e scarpe.
- **Strato esterno:** sempre con la stagione fredda (se manca, l’app lo segnala), facoltativo con la mezza stagione, mai con quella calda.
- **Accessori:** al massimo uno, facoltativo.

### Come l’app sceglie

1. Tiene solo i capi adatti alla stagione e all’occasione.
2. Forma tutte le combinazioni complete.
3. Elimina quelle escluse da una regola di armonia.
4. Assegna alle altre punti e stelle.
5. Mostra le tre migliori, che differiscono tra loro almeno per il sopra, il sotto o il capo intero. A parità di punti passa avanti quella mai proposta.

Le occasioni filtrano i capi in base allo stile:

| Occasione | Stili ammessi |
| --- | --- |
| Tempo libero | Casual |
| Lavoro | Elegante, casual |
| Serata | Elegante, casual |
| Sport | Sportivo |

Se manca una categoria, l’app dice quale. Se nessuna combinazione arriva a 3 stelle, lo dice e invita a cambiare occasione o stagione.

## Regole di armonia e stelle

Ogni outfit parte da tre regole, per un massimo di 100 punti. Basta un’esclusione e l’outfit non viene mostrato.

| Regola | Punti pieni | Punti a metà | Escluso |
| --- | --- | --- | --- |
| Colori | 45: solo neutri, un solo colore oppure colori tutti vicini | 23: una sola coppia in contrasto | Più coppie in contrasto |
| Stile | 35: tutti i capi hanno uno stile in comune | 18: nessuno stile in comune, ma senza unire elegante e sportivo | Un capo solo elegante con uno solo sportivo |
| Fantasie | 20: nessuna o una | 10: due, con un colore in comune | Tre o più, oppure due senza colori in comune |

I punti diventano stelle:

| Stelle | Punti | Messaggio |
| --- | --- | --- |
| 5 | 85–100 | Questa combinazione funziona particolarmente bene |
| 4 | 70–84 | Funziona bene |
| 3 | 55–69 | Funziona, con un accostamento più audace |
| Non mostrato | Meno di 55 |  |

Tre esempi, utili anche per verificare l’app:

| Outfit | Colori | Stile | Fantasie | Totale |
| --- | --- | --- | --- | --- |
| Camicia azzurra, pantaloni beige, sneakers bianche; tutto casual | 45 | 35 | 20 | 100, 5 stelle |
| Camicia bianca elegante, jeans blu scuro e sneakers bianche casual | 45 | 18 | 20 | 83, 4 stelle |
| Camicia rossa a quadri e pantaloni verdi casual, scarpe nere eleganti | 23 | 18 | 20 | 61, 3 stelle |

### Cosa si aggiunge alle stelle

- **Spiegazione:** una frase dice perché l’outfit funziona. Toccando le stelle si vedono i punti di ogni regola.
- **Etichetta “insolito”:** compare quando l’outfit ha un contrasto di colore o mescola due stili. Serve a trovare idee meno scontate.
- **“Mi piace” e “non mi piace”:** cambiano l’ordine delle proposte, mai le stelle. Un outfit che non piace non viene riproposto.

## Schermate

| Schermata | Cosa si vede | Cosa si può fare |
| --- | --- | --- |
| Outfit | Tre proposte con foto, stelle e spiegazione | Scegliere occasione e stagione, partire da un capo preciso, votare, salvare, chiederne altre |
| Guardaroba | Le foto di tutti i capi | Filtrare per categoria, colore e stagione |
| Capo | La scheda di un vestito | Aggiungere, correggere, eliminare |
| Preferiti | Gli outfit salvati | Rivederli e toglierli |

## Tappe di sviluppo

Le tappe 1, 3, 4 e 5 sono costruite e provate con dati di esempio. Restano la 2 e la 6, che richiedono i capi veri.

| Tappa | Cosa si fa | È finita quando |
| --- | --- | --- |
| 1. Documento | Si chiudono le scelte del prototipo | Il documento è approvato |
| 2. Primi capi | Si fotografano circa dieci capi: almeno tre sopra, tre sotto e due paia di scarpe | Le dieci schede sono controllate |
| 3. Guardaroba | Si costruiscono le schermate Guardaroba e Capo | Un capo si aggiunge, si corregge e si elimina, e resta salvato alla riapertura |
| 4. Outfit | Si costruiscono regole, stelle e schermata Outfit | I tre esempi danno 100, 83 e 61 punti, e nessuna proposta viola una regola |
| 5. Preferiti e voti | Si aggiungono salvataggio e “mi piace” | Un outfit salvato si ritrova, e uno che non piace non torna |
| 6. Guardaroba completo | Si caricano tutti i 40–50 capi | L’app si usa ogni giorno e le regole che danno outfit brutti sono corrette |

Punti e soglie stanno in un unico elenco, così si correggono senza riscrivere l’app.

## Dopo il prototipo

- **Disponibilità:** si vede quali vestiti sono utilizzabili e quali no, e gli outfit usano solo i primi.
- **Dati dal web:** abbinamenti già riusciti arricchiscono le regole, se quelle di partenza non bastano.
- **Foto indossate:** si aggiungono agli outfit preferiti, per ricordare come stanno addosso.
