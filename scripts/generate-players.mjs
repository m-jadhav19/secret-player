import { writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Compact rows: name|nat|pos|year|club1;club2;...
const RAW = `
Pelé|Brazil|ST|1940|Santos;New York Cosmos
Garrincha|Brazil|RW|1933|Botafogo;Corinthians
Zico|Brazil|AM|1953|Flamengo;Udinese;Kashima Antlers
Sócrates|Brazil|AM|1954|Corinthians;Fiorentina
Romário|Brazil|ST|1966|Vasco da Gama;PSV;Barcelona;Flamengo
Bebeto|Brazil|ST|1964|Flamengo;Deportivo La Coruña;Vasco da Gama
Ronaldo|Brazil|ST|1976|Cruzeiro;PSV;Barcelona;Inter;Real Madrid;Milan;Corinthians
Rivaldo|Brazil|AM|1972|Palmeiras;Deportivo La Coruña;Barcelona;Milan;Olympiacos
Ronaldinho|Brazil|AM|1980|Grêmio;Paris Saint-Germain;Barcelona;Milan;Flamengo;Atlético Mineiro
Kaká|Brazil|AM|1982|São Paulo;Milan;Real Madrid;Orlando City
Roberto Carlos|Brazil|LB|1973|Palmeiras;Inter;Real Madrid;Fenerbahçe;Anzhi
Cafu|Brazil|RB|1970|São Paulo;Roma;Milan
Dani Alves|Brazil|RB|1983|Sevilla;Barcelona;Juventus;Paris Saint-Germain;São Paulo
Thiago Silva|Brazil|CB|1984|Fluminense;Milan;Paris Saint-Germain;Chelsea;Fluminense
Marcelo|Brazil|LB|1988|Fluminense;Real Madrid;Olympiacos
Neymar|Brazil|LW|1992|Santos;Barcelona;Paris Saint-Germain;Al Hilal;Santos
Philippe Coutinho|Brazil|AM|1992|Inter;Liverpool;Barcelona;Bayern Munich;Aston Villa;Vasco da Gama
Vinícius Júnior|Brazil|LW|2000|Flamengo;Real Madrid
Rodrygo|Brazil|RW|2001|Santos;Real Madrid
Casemiro|Brazil|DM|1992|São Paulo;Real Madrid;Manchester United
Alisson|Brazil|GK|1992|Internacional;Roma;Liverpool
Ederson|Brazil|GK|1993|Rio Ave;Benfica;Manchester City
Richarlison|Brazil|ST|1997|Fluminense;Watford;Everton;Tottenham
Gabriel Jesus|Brazil|ST|1997|Palmeiras;Manchester City;Arsenal
Raphinha|Brazil|RW|1996|Sporting CP;Rennes;Leeds United;Barcelona
Bruno Guimarães|Brazil|CM|1997|Athletico Paranaense;Lyon;Newcastle United
Endrick|Brazil|ST|2006|Palmeiras;Real Madrid
Lucas Paquetá|Brazil|AM|1997|Flamengo;Milan;Lyon;West Ham
Marquinhos|Brazil|CB|1994|Corinthians;Roma;Paris Saint-Germain
Fabinho|Brazil|DM|1993|Rio Ave;Monaco;Liverpool;Al Ittihad
Firmino|Brazil|ST|1991|Hoffenheim;Liverpool;Al Ahli
Willian|Brazil|RW|1988|Shakhtar Donetsk;Chelsea;Arsenal;Fulham;Corinthians
David Luiz|Brazil|CB|1987|Benfica;Chelsea;Paris Saint-Germain;Arsenal;Flamengo
Hulk|Brazil|ST|1986|Porto;Zenit;Shanghai SIPG;Atlético Mineiro
Oscar|Brazil|AM|1991|São Paulo;Chelsea;Shanghai SIPG
Paulinho|Brazil|CM|1988|Corinthians;Tottenham;Guangzhou Evergrande;Barcelona;Al Ahli
Fernandinho|Brazil|DM|1985|Shakhtar Donetsk;Manchester City;Athletico Paranaense
Juninho Pernambucano|Brazil|AM|1975|Vasco da Gama;Lyon;Al Gharafa;New York Red Bulls
Dida|Brazil|GK|1973|Cruzeiro;Milan;Internacional
Júlio César|Brazil|GK|1979|Flamengo;Inter;Queens Park Rangers;Benfica
Maicon|Brazil|RB|1981|Monaco;Inter;Manchester City;Roma
Lúcio|Brazil|CB|1978|Bayer Leverkusen;Bayern Munich;Inter;Juventus
Adriano|Brazil|ST|1982|Flamengo;Inter;Roma;São Paulo
Robinho|Brazil|LW|1984|Santos;Real Madrid;Manchester City;Milan
Fred|Brazil|CM|1993|Shakhtar Donetsk;Manchester United;Fulham
Antony|Brazil|RW|2000|São Paulo;Ajax;Manchester United;Real Betis
Martinelli|Brazil|LW|2001|Ituano;Arsenal
Joelinton|Brazil|CM|1996|Hoffenheim;Newcastle United
Éder Militão|Brazil|CB|1998|São Paulo;Porto;Real Madrid
Bremer|Brazil|CB|1997|Atlético Mineiro;Torino;Juventus
Savinho|Brazil|RW|2004|Atlético Mineiro;PSV;Girona;Manchester City
Diego Maradona|Argentina|AM|1960|Argentinos Juniors;Boca Juniors;Barcelona;Napoli;Sevilla
Lionel Messi|Argentina|RW|1987|Barcelona;Paris Saint-Germain;Inter Miami
Gabriel Batistuta|Argentina|ST|1969|Boca Juniors;Fiorentina;Roma;Inter
Juan Román Riquelme|Argentina|AM|1978|Boca Juniors;Barcelona;Villarreal
Hernán Crespo|Argentina|ST|1975|River Plate;Parma;Lazio;Inter;Chelsea;Milan
Javier Zanetti|Argentina|RB|1973|Banfield;Inter
Pablo Aimar|Argentina|AM|1979|River Plate;Valencia;Zaragoza;Benfica
Carlos Tevez|Argentina|ST|1984|Boca Juniors;Corinthians;West Ham;Manchester United;Manchester City;Juventus
Sergio Agüero|Argentina|ST|1988|Independiente;Atlético Madrid;Manchester City;Barcelona
Ángel Di María|Argentina|RW|1988|Rosario Central;Benfica;Real Madrid;Manchester United;Paris Saint-Germain;Juventus
Gonzalo Higuaín|Argentina|ST|1987|River Plate;Real Madrid;Napoli;Juventus;Milan;Chelsea;Inter Miami
Javier Mascherano|Argentina|DM|1984|River Plate;Corinthians;West Ham;Liverpool;Barcelona
Paulo Dybala|Argentina|AM|1993|Instituto;Palermo;Juventus;Roma
Lautaro Martínez|Argentina|ST|1997|Racing Club;Inter
Julián Álvarez|Argentina|ST|2000|River Plate;Manchester City;Atlético Madrid
Enzo Fernández|Argentina|CM|2001|River Plate;Benfica;Chelsea
Alexis Mac Allister|Argentina|CM|1998|Argentinos Juniors;Brighton;Liverpool
Rodrigo De Paul|Argentina|CM|1994|Racing Club;Udinese;Atlético Madrid
Emiliano Martínez|Argentina|GK|1992|Arsenal;Aston Villa
Nicolás Otamendi|Argentina|CB|1988|Vélez Sarsfield;Porto;Valencia;Manchester City;Benfica
Cristian Romero|Argentina|CB|1998|Belgrano;Genoa;Atalanta;Tottenham
Lisandro Martínez|Argentina|CB|1998|Defensa y Justicia;Ajax;Manchester United
Leandro Paredes|Argentina|DM|1994|Boca Juniors;Roma;Zenit;Paris Saint-Germain;Juventus
Mauro Icardi|Argentina|ST|1993|Sampdoria;Inter;Paris Saint-Germain;Galatasaray
Diego Simeone|Argentina|CM|1970|Vélez Sarsfield;Pisa;Sevilla;Atlético Madrid;Inter;Lazio
Mario Kempes|Argentina|ST|1954|Instituto;Rosario Central;Valencia;River Plate
Cristiano Ronaldo|Portugal|ST|1985|Sporting CP;Manchester United;Real Madrid;Juventus;Al Nassr
Eusébio|Portugal|ST|1942|Benfica
Luís Figo|Portugal|RW|1972|Sporting CP;Barcelona;Real Madrid;Inter
Rui Costa|Portugal|AM|1972|Benfica;Fiorentina;Milan
Deco|Portugal|AM|1977|Porto;Barcelona;Chelsea;Fluminense
Ricardo Carvalho|Portugal|CB|1978|Porto;Chelsea;Real Madrid;Monaco
Pepe|Portugal|CB|1983|Porto;Real Madrid;Beşiktaş;Porto
Nani|Portugal|LW|1986|Sporting CP;Manchester United;Fenerbahçe;Valencia;Orlando City
João Moutinho|Portugal|CM|1986|Sporting CP;Porto;Monaco;Wolves
Bernardo Silva|Portugal|AM|1994|Benfica;Monaco;Manchester City
Bruno Fernandes|Portugal|AM|1994|Novara;Udinese;Sampdoria;Sporting CP;Manchester United
João Félix|Portugal|AM|1999|Benfica;Atlético Madrid;Chelsea;Barcelona;Milan
Rúben Dias|Portugal|CB|1997|Benfica;Manchester City
Diogo Jota|Portugal|ST|1996|Paços de Ferreira;Porto;Wolves;Liverpool
Rafael Leão|Portugal|LW|1999|Sporting CP;Lille;Milan
Pedro Neto|Portugal|RW|2000|Braga;Wolves;Chelsea
Gonçalo Ramos|Portugal|ST|2001|Benfica;Paris Saint-Germain
Vitinha|Portugal|CM|2000|Porto;Wolves;Paris Saint-Germain
Nuno Mendes|Portugal|LB|2002|Sporting CP;Paris Saint-Germain
João Cancelo|Portugal|RB|1994|Benfica;Valencia;Inter;Manchester City;Bayern Munich;Barcelona;Al Hilal
Ricardo Quaresma|Portugal|RW|1983|Sporting CP;Barcelona;Porto;Inter;Chelsea;Beşiktaş
Xavi|Spain|CM|1980|Barcelona;Al Sadd
Andrés Iniesta|Spain|CM|1984|Barcelona;Vissel Kobe
Sergio Ramos|Spain|CB|1986|Sevilla;Real Madrid;Paris Saint-Germain;Sevilla
Iker Casillas|Spain|GK|1981|Real Madrid;Porto
Xabi Alonso|Spain|CM|1981|Real Sociedad;Liverpool;Real Madrid;Bayern Munich
David Villa|Spain|ST|1981|Sporting Gijón;Zaragoza;Valencia;Barcelona;Atlético Madrid;New York City FC
Fernando Torres|Spain|ST|1984|Atlético Madrid;Liverpool;Chelsea;Milan;Atlético Madrid
Raúl|Spain|ST|1977|Real Madrid;Schalke 04;Al Sadd;New York Cosmos
Carles Puyol|Spain|CB|1978|Barcelona
Gerard Piqué|Spain|CB|1987|Manchester United;Barcelona
Cesc Fàbregas|Spain|CM|1987|Arsenal;Barcelona;Chelsea;Monaco;Como
David Silva|Spain|AM|1986|Valencia;Manchester City;Real Sociedad
Sergio Busquets|Spain|DM|1988|Barcelona;Inter Miami
Jordi Alba|Spain|LB|1989|Valencia;Barcelona;Inter Miami
Pedro|Spain|RW|1987|Barcelona;Chelsea;Roma;Lazio
Isco|Spain|AM|1992|Málaga;Real Madrid;Sevilla;Real Betis
Álvaro Morata|Spain|ST|1992|Real Madrid;Juventus;Chelsea;Atlético Madrid;Milan;Galatasaray
Rodri|Spain|DM|1996|Villarreal;Atlético Madrid;Manchester City
Pedri|Spain|CM|2002|Las Palmas;Barcelona
Gavi|Spain|CM|2004|Barcelona
Lamine Yamal|Spain|RW|2007|Barcelona
Nico Williams|Spain|LW|2002|Athletic Bilbao
Dani Carvajal|Spain|RB|1992|Real Madrid;Bayer Leverkusen;Real Madrid
Unai Simón|Spain|GK|1997|Athletic Bilbao
Mikel Oyarzabal|Spain|ST|1997|Real Sociedad
Dani Olmo|Spain|AM|1998|Dinamo Zagreb;RB Leipzig;Barcelona
Ferran Torres|Spain|ST|2000|Valencia;Manchester City;Barcelona
Iago Aspas|Spain|ST|1987|Celta Vigo;Liverpool;Sevilla;Celta Vigo
Koke|Spain|CM|1992|Atlético Madrid
Thiago Alcântara|Spain|CM|1991|Barcelona;Bayern Munich;Liverpool
Juan Mata|Spain|AM|1988|Valencia;Chelsea;Manchester United;Galatasaray
Santi Cazorla|Spain|AM|1984|Villarreal;Málaga;Arsenal;Villarreal
Fernando Hierro|Spain|CB|1968|Valladolid;Real Madrid;Qatar SC;Bolton
Zinedine Zidane|France|AM|1972|Cannes;Bordeaux;Juventus;Real Madrid
Michel Platini|France|AM|1955|Nancy;Saint-Étienne;Juventus
Thierry Henry|France|ST|1977|Monaco;Juventus;Arsenal;Barcelona;New York Red Bulls
Eric Cantona|France|ST|1966|Auxerre;Marseille;Nîmes;Leeds United;Manchester United
Patrick Vieira|France|CM|1976|Cannes;Milan;Arsenal;Juventus;Inter;Manchester City
Claude Makélélé|France|DM|1973|Nantes;Marseille;Celta Vigo;Real Madrid;Chelsea;Paris Saint-Germain
Lilian Thuram|France|CB|1972|Monaco;Parma;Juventus;Barcelona
Marcel Desailly|France|CB|1968|Nantes;Marseille;Milan;Chelsea
Fabien Barthez|France|GK|1971|Toulouse;Marseille;Monaco;Manchester United
David Trezeguet|France|ST|1977|Monaco;Juventus;Hércules;River Plate
Robert Pirès|France|LW|1973|Metz;Marseille;Arsenal;Villarreal;Aston Villa
Franck Ribéry|France|LW|1983|Metz;Galatasaray;Marseille;Bayern Munich;Fiorentina
Karim Benzema|France|ST|1987|Lyon;Real Madrid;Al Ittihad
Hugo Lloris|France|GK|1986|Nice;Lyon;Tottenham;Los Angeles FC
Paul Pogba|France|CM|1993|Manchester United;Juventus;Manchester United;Juventus
Antoine Griezmann|France|ST|1991|Real Sociedad;Atlético Madrid;Barcelona;Atlético Madrid
Kylian Mbappé|France|ST|1998|Monaco;Paris Saint-Germain;Real Madrid
N'Golo Kanté|France|DM|1991|Boulogne;Caen;Leicester City;Chelsea;Al Ittihad
Olivier Giroud|France|ST|1986|Grenoble;Tours;Montpellier;Arsenal;Chelsea;Milan;Los Angeles FC
Raphaël Varane|France|CB|1993|Lens;Real Madrid;Manchester United;Como
Blaise Matuidi|France|CM|1987|Troyes;Saint-Étienne;Paris Saint-Germain;Juventus;Inter Miami
Ousmane Dembélé|France|RW|1997|Rennes;Borussia Dortmund;Barcelona;Paris Saint-Germain
Kingsley Coman|France|LW|1996|Paris Saint-Germain;Juventus;Bayern Munich
Aurélien Tchouaméni|France|DM|2000|Bordeaux;Monaco;Real Madrid
Eduardo Camavinga|France|CM|2002|Rennes;Real Madrid
Jules Koundé|France|CB|1998|Bordeaux;Sevilla;Barcelona
Dayot Upamecano|France|CB|1998|Red Bull Salzburg;RB Leipzig;Bayern Munich
Mike Maignan|France|GK|1995|Lille;Milan
Marcus Thuram|France|ST|1997|Sochaux;Guingamp;Borussia Mönchengladbach;Inter
Bradley Barcola|France|LW|2002|Lyon;Paris Saint-Germain
William Saliba|France|CB|2001|Saint-Étienne;Arsenal;Nice;Marseille;Arsenal
Yaya Touré|Ivory Coast|CM|1983|Beveren;Metalurh Donetsk;Olympiacos;Monaco;Barcelona;Manchester City
Didier Drogba|Ivory Coast|ST|1978|Le Mans;Guingamp;Marseille;Chelsea;Shanghai Shenhua;Galatasaray
Wilfried Zaha|Ivory Coast|LW|1992|Crystal Palace;Manchester United;Crystal Palace;Galatasaray;Lyon
Bobby Charlton|England|AM|1937|Manchester United;Preston North End
Bobby Moore|England|CB|1941|West Ham;Fulham
Gary Lineker|England|ST|1960|Leicester City;Everton;Barcelona;Tottenham;Nagoya Grampus
Paul Gascoigne|England|AM|1967|Newcastle United;Tottenham;Lazio;Rangers;Middlesbrough
Alan Shearer|England|ST|1970|Southampton;Blackburn Rovers;Newcastle United
David Beckham|England|RM|1975|Manchester United;Real Madrid;LA Galaxy;Milan;Paris Saint-Germain
Steven Gerrard|England|CM|1980|Liverpool;LA Galaxy
Frank Lampard|England|CM|1978|West Ham;Chelsea;Manchester City;New York City FC
Paul Scholes|England|CM|1974|Manchester United
Ryan Giggs|Wales|LW|1973|Manchester United
Wayne Rooney|England|ST|1985|Everton;Manchester United;Everton;DC United;Derby County
John Terry|England|CB|1980|Chelsea;Aston Villa
Rio Ferdinand|England|CB|1978|West Ham;Leeds United;Manchester United;Queens Park Rangers
Ashley Cole|England|LB|1980|Arsenal;Chelsea;Roma;LA Galaxy
Michael Owen|England|ST|1979|Liverpool;Real Madrid;Newcastle United;Manchester United;Stoke City
Harry Kane|England|ST|1993|Tottenham;Bayern Munich
Raheem Sterling|England|LW|1994|Liverpool;Manchester City;Chelsea;Arsenal
Marcus Rashford|England|LW|1997|Manchester United;Aston Villa
Bukayo Saka|England|RW|2001|Arsenal
Phil Foden|England|AM|2000|Manchester City
Jude Bellingham|England|CM|2003|Birmingham City;Borussia Dortmund;Real Madrid
Declan Rice|England|DM|1999|West Ham;Arsenal
Jordan Henderson|England|CM|1990|Sunderland;Liverpool;Al Ettifaq;Ajax
Kyle Walker|England|RB|1990|Sheffield United;Tottenham;Manchester City;Milan
Harry Maguire|England|CB|1993|Sheffield United;Hull City;Leicester City;Manchester United
John Stones|England|CB|1994|Barnsley;Everton;Manchester City
Nick Pope|England|GK|1992|Charlton Athletic;Bury;Burnley;Newcastle United
Jordan Pickford|England|GK|1994|Sunderland;Everton
Jack Grealish|England|LW|1995|Aston Villa;Manchester City
Mason Mount|England|AM|1999|Chelsea;Manchester United
Cole Palmer|England|AM|2002|Manchester City;Chelsea
Trent Alexander-Arnold|England|RB|1998|Liverpool;Real Madrid
Luke Shaw|England|LB|1995|Southampton;Manchester United
James Maddison|England|AM|1996|Coventry City;Norwich City;Leicester City;Tottenham
Ollie Watkins|England|ST|1995|Exeter City;Brentford;Aston Villa
Jamie Vardy|England|ST|1987|Fleetwood Town;Leicester City
Ben White|England|CB|1997|Brighton;Leeds United;Arsenal
Jadon Sancho|England|LW|2000|Manchester City;Borussia Dortmund;Manchester United;Chelsea;Borussia Dortmund
Gareth Bale|Wales|RW|1989|Southampton;Tottenham;Real Madrid;Tottenham;Los Angeles FC
Aaron Ramsey|Wales|CM|1990|Cardiff City;Arsenal;Juventus;Nice;Cardiff City
George Best|Northern Ireland|RW|1946|Manchester United;Fulham;Los Angeles Aztecs
Roy Keane|Ireland|CM|1971|Nottingham Forest;Manchester United;Celtic
Robbie Keane|Ireland|ST|1980|Wolves;Coventry City;Inter;Leeds United;Tottenham;Liverpool;LA Galaxy
Kenny Dalglish|Scotland|ST|1951|Celtic;Liverpool
Andrew Robertson|Scotland|LB|1994|Queen's Park;Dundee United;Hull City;Liverpool
Scott McTominay|Scotland|CM|1996|Manchester United;Napoli
Franz Beckenbauer|Germany|CB|1945|Bayern Munich;New York Cosmos;Hamburg
Gerd Müller|Germany|ST|1945|Bayern Munich;Fort Lauderdale Strikers
Lothar Matthäus|Germany|CM|1961|Borussia Mönchengladbach;Bayern Munich;Inter;Bayern Munich;MetroStars
Oliver Kahn|Germany|GK|1969|Karlsruhe;Bayern Munich
Jürgen Klinsmann|Germany|ST|1964|Stuttgart;Inter;Monaco;Tottenham;Bayern Munich;Sampdoria
Miroslav Klose|Germany|ST|1978|Kaiserslautern;Werder Bremen;Bayern Munich;Lazio
Michael Ballack|Germany|CM|1976|Chemnitzer;Kaiserslautern;Bayer Leverkusen;Bayern Munich;Chelsea
Philipp Lahm|Germany|RB|1983|Bayern Munich;Stuttgart;Bayern Munich
Bastian Schweinsteiger|Germany|CM|1984|Bayern Munich;Manchester United;Chicago Fire
Manuel Neuer|Germany|GK|1986|Schalke 04;Bayern Munich
Thomas Müller|Germany|AM|1989|Bayern Munich
Toni Kroos|Germany|CM|1990|Bayern Munich;Bayer Leverkusen;Bayern Munich;Real Madrid
Mesut Özil|Germany|AM|1988|Schalke 04;Werder Bremen;Real Madrid;Arsenal;Fenerbahçe
Mario Götze|Germany|AM|1992|Borussia Dortmund;Bayern Munich;Borussia Dortmund;PSV;Eintracht Frankfurt
Marco Reus|Germany|AM|1989|Rot Weiss Ahlen;Borussia Mönchengladbach;Borussia Dortmund;LA Galaxy
Mats Hummels|Germany|CB|1988|Bayern Munich;Borussia Dortmund;Bayern Munich;Borussia Dortmund
Ilkay Gündoğan|Germany|CM|1990|Bochum;Nürnberg;Borussia Dortmund;Manchester City;Barcelona;Manchester City
Joshua Kimmich|Germany|DM|1995|RB Leipzig;Bayern Munich
Leon Goretzka|Germany|CM|1995|Bochum;Schalke 04;Bayern Munich
Kai Havertz|Germany|AM|1999|Bayer Leverkusen;Chelsea;Arsenal
Jamal Musiala|Germany|AM|2003|Bayern Munich
Florian Wirtz|Germany|AM|2003|Bayer Leverkusen;Liverpool
Serge Gnabry|Germany|RW|1995|Arsenal;West Bromwich Albion;Werder Bremen;Bayern Munich
Leroy Sané|Germany|LW|1996|Schalke 04;Manchester City;Bayern Munich
Antonio Rüdiger|Germany|CB|1993|Stuttgart;Roma;Chelsea;Real Madrid
Marc-André ter Stegen|Germany|GK|1992|Borussia Mönchengladbach;Barcelona
Paolo Maldini|Italy|CB|1968|Milan
Franco Baresi|Italy|CB|1960|Milan
Alessandro Nesta|Italy|CB|1976|Lazio;Milan;Montreal Impact
Fabio Cannavaro|Italy|CB|1973|Napoli;Parma;Inter;Juventus;Real Madrid;Al Ahli
Gianluigi Buffon|Italy|GK|1978|Parma;Juventus;Paris Saint-Germain;Juventus;Parma
Francesco Totti|Italy|AM|1976|Roma
Alessandro Del Piero|Italy|ST|1974|Padova;Juventus;Sydney FC
Roberto Baggio|Italy|AM|1967|Vicenza;Fiorentina;Juventus;Milan;Bologna;Inter;Brescia
Andrea Pirlo|Italy|CM|1979|Brescia;Inter;Milan;Juventus;New York City FC
Gennaro Gattuso|Italy|DM|1978|Perugia;Rangers;Salernitana;Milan;Sion
Christian Vieri|Italy|ST|1973|Torino;Atalanta;Juventus;Atlético Madrid;Lazio;Inter;Milan
Filippo Inzaghi|Italy|ST|1973|Piacenza;Parma;Atalanta;Juventus;Milan
Giorgio Chiellini|Italy|CB|1984|Livorno;Fiorentina;Juventus;Los Angeles FC
Leonardo Bonucci|Italy|CB|1987|Inter;Bari;Juventus;Milan;Juventus;Union Berlin
Daniele De Rossi|Italy|DM|1983|Roma;Boca Juniors
Marco Verratti|Italy|CM|1992|Pescara;Paris Saint-Germain;Al Arabi
Jorginho|Italy|CM|1991|Hellas Verona;Napoli;Chelsea;Arsenal;Flamengo
Lorenzo Insigne|Italy|LW|1991|Napoli;Toronto FC
Ciro Immobile|Italy|ST|1990|Siena;Genoa;Juventus;Torino;Sevilla;Lazio;Beşiktaş
Federico Chiesa|Italy|RW|1997|Fiorentina;Juventus;Liverpool
Nicolo Barella|Italy|CM|1997|Cagliari;Inter
Sandro Tonali|Italy|CM|2000|Brescia;Milan;Newcastle United
Gianluigi Donnarumma|Italy|GK|1999|Milan;Paris Saint-Germain
Alessandro Bastoni|Italy|CB|1999|Atalanta;Parma;Inter
Mario Balotelli|Italy|ST|1990|Inter;Manchester City;Milan;Liverpool;Nice;Marseille
Johan Cruyff|Netherlands|AM|1947|Ajax;Barcelona;Los Angeles Aztecs;Feyenoord
Marco van Basten|Netherlands|ST|1964|Ajax;Milan
Ruud Gullit|Netherlands|AM|1962|Haarlem;Feyenoord;PSV;Milan;Sampdoria;Chelsea
Frank Rijkaard|Netherlands|DM|1962|Ajax;Sporting CP;Zaragoza;Milan;Ajax
Dennis Bergkamp|Netherlands|ST|1969|Ajax;Inter;Arsenal
Patrick Kluivert|Netherlands|ST|1976|Ajax;Milan;Barcelona;Newcastle United;Valencia;PSV
Ruud van Nistelrooy|Netherlands|ST|1976|Den Bosch;Heerenveen;PSV;Manchester United;Real Madrid;Hamburg
Arjen Robben|Netherlands|RW|1984|Groningen;PSV;Chelsea;Real Madrid;Bayern Munich;Groningen
Wesley Sneijder|Netherlands|AM|1984|Ajax;Real Madrid;Inter;Galatasaray;Nice
Robin van Persie|Netherlands|ST|1983|Feyenoord;Arsenal;Manchester United;Fenerbahçe;Feyenoord
Edwin van der Sar|Netherlands|GK|1970|Ajax;Juventus;Fulham;Manchester United
Virgil van Dijk|Netherlands|CB|1991|Groningen;Celtic;Southampton;Liverpool
Memphis Depay|Netherlands|ST|1994|PSV;Manchester United;Lyon;Barcelona;Atlético Madrid
Frenkie de Jong|Netherlands|CM|1997|Willem II;Ajax;Barcelona
Matthijs de Ligt|Netherlands|CB|1999|Ajax;Juventus;Bayern Munich;Manchester United
Cody Gakpo|Netherlands|LW|1999|PSV;Liverpool
Xavi Simons|Netherlands|AM|2003|Paris Saint-Germain;PSV;RB Leipzig
Nathan Aké|Netherlands|CB|1995|Chelsea;Watford;Bournemouth;Manchester City
Clarence Seedorf|Netherlands|CM|1976|Ajax;Sampdoria;Real Madrid;Inter;Milan;Botafogo
Ryan Gravenberch|Netherlands|CM|2002|Ajax;Bayern Munich;Liverpool
Kevin De Bruyne|Belgium|AM|1991|Genk;Chelsea;Werder Bremen;Wolfsburg;Manchester City
Eden Hazard|Belgium|LW|1991|Lille;Chelsea;Real Madrid
Romelu Lukaku|Belgium|ST|1993|Anderlecht;Chelsea;West Bromwich Albion;Everton;Manchester United;Inter;Roma;Napoli
Thibaut Courtois|Belgium|GK|1992|Genk;Atlético Madrid;Chelsea;Real Madrid
Vincent Kompany|Belgium|CB|1986|Anderlecht;Hamburger SV;Manchester City;Anderlecht
Jan Vertonghen|Belgium|CB|1987|Ajax;Tottenham;Benfica;Anderlecht
Toby Alderweireld|Belgium|CB|1989|Ajax;Atlético Madrid;Southampton;Tottenham
Axel Witsel|Belgium|DM|1989|Standard Liège;Benfica;Zenit;Borussia Dortmund;Atlético Madrid
Dries Mertens|Belgium|ST|1987|Utrecht;PSV;Napoli;Galatasaray
Youri Tielemans|Belgium|CM|1997|Anderlecht;Monaco;Leicester City;Aston Villa
Jérémy Doku|Belgium|LW|2002|Anderlecht;Rennes;Manchester City
Leandro Trossard|Belgium|LW|1994|Genk;OH Leuven;Brighton;Arsenal
Luis Suárez|Uruguay|ST|1987|Nacional;Groningen;Ajax;Liverpool;Barcelona;Atlético Madrid;Grêmio;Inter Miami
Diego Forlán|Uruguay|ST|1979|Independiente;Manchester United;Villarreal;Atlético Madrid;Inter
Edinson Cavani|Uruguay|ST|1987|Danubio;Palermo;Napoli;Paris Saint-Germain;Manchester United;Valencia;Boca Juniors
Diego Godín|Uruguay|CB|1986|Cerro;Nacional;Villarreal;Atlético Madrid;Inter;Cagliari
José María Giménez|Uruguay|CB|1995|Danubio;Atlético Madrid
Federico Valverde|Uruguay|CM|1998|Peñarol;Real Madrid
Darwin Núñez|Uruguay|ST|1999|Peñarol;Almería;Benfica;Liverpool
Ronald Araújo|Uruguay|CB|1999|Rentistas;Boston River;Barcelona
Manuel Ugarte|Uruguay|DM|2001|Fénix;Famalicão;Sporting CP;Paris Saint-Germain;Manchester United
Alexis Sánchez|Chile|ST|1988|Cobreloa;Udinese;Barcelona;Arsenal;Manchester United;Inter;Marseille
Arturo Vidal|Chile|CM|1987|Colo-Colo;Bayer Leverkusen;Juventus;Bayern Munich;Barcelona;Inter;Flamengo
Claudio Bravo|Chile|GK|1983|Colo-Colo;Real Sociedad;Barcelona;Manchester City;Real Betis
James Rodríguez|Colombia|AM|1991|Envigado;Banfield;Porto;Monaco;Real Madrid;Bayern Munich;Everton
Radamel Falcao|Colombia|ST|1986|River Plate;Porto;Atlético Madrid;Monaco;Manchester United;Chelsea;Galatasaray
Juan Cuadrado|Colombia|RW|1988|Independiente Medellín;Udinese;Fiorentina;Chelsea;Juventus;Inter
Luis Díaz|Colombia|LW|1997|Junior;Porto;Liverpool;Bayern Munich
Davinson Sánchez|Colombia|CB|1996|Atlético Nacional;Ajax;Tottenham;Galatasaray
Moises Caicedo|Ecuador|DM|2001|Independiente del Valle;Brighton;Chelsea
Antonio Valencia|Ecuador|RB|1985|El Nacional;Villarreal;Wigan Athletic;Manchester United
George Weah|Liberia|ST|1966|Monaco;Paris Saint-Germain;Milan;Chelsea;Manchester City;Marseille
Samuel Eto'o|Cameroon|ST|1981|Real Madrid;Mallorca;Barcelona;Inter;Anzhi;Chelsea;Everton
Roger Milla|Cameroon|ST|1952|Tonnerre Yaoundé;Valenciennes;Monaco;Bastia;Saint-Étienne;Montpellier
Jay-Jay Okocha|Nigeria|AM|1973|Eintracht Frankfurt;Fenerbahçe;Paris Saint-Germain;Bolton
Nwankwo Kanu|Nigeria|ST|1976|Ajax;Inter;Arsenal;West Bromwich Albion;Portsmouth
Victor Osimhen|Nigeria|ST|1998|Wolfsburg;Charleroi;Lille;Napoli;Galatasaray
Ademola Lookman|Nigeria|LW|1997|Charlton Athletic;Everton;RB Leipzig;Fulham;Leicester City;Atalanta
Sadio Mané|Senegal|LW|1992|Metz;Red Bull Salzburg;Southampton;Liverpool;Bayern Munich;Al Nassr
Kalidou Koulibaly|Senegal|CB|1991|Metz;Genk;Napoli;Chelsea;Al Hilal
Édouard Mendy|Senegal|GK|1992|Cherbourg;Marseille;Reims;Rennes;Chelsea;Al Ahli
Mohamed Salah|Egypt|RW|1992|El Mokawloon;Basel;Chelsea;Fiorentina;Roma;Liverpool
Riyad Mahrez|Algeria|RW|1991|Quimper;Le Havre;Leicester City;Manchester City;Al Ahli
Pierre-Emerick Aubameyang|Gabon|ST|1989|Milan;Dijon;Lille;Saint-Étienne;Borussia Dortmund;Arsenal;Barcelona;Chelsea;Marseille
Achraf Hakimi|Morocco|RB|1998|Real Madrid;Borussia Dortmund;Inter;Paris Saint-Germain
Hakim Ziyech|Morocco|RW|1993|Heerenveen;Twente;Ajax;Chelsea;Galatasaray
Sofyan Amrabat|Morocco|DM|1996|Utrecht;Club Brugge;Fiorentina;Manchester United;Fenerbahçe
André Onana|Cameroon|GK|1996|Ajax;Inter;Manchester United
Thomas Partey|Ghana|DM|1993|Atlético Madrid;Arsenal;Villarreal
Mohammed Kudus|Ghana|AM|2000|Nordsjælland;Ajax;West Ham
Michael Essien|Ghana|CM|1982|Bastia;Lyon;Chelsea;Real Madrid;Milan
Zlatan Ibrahimović|Sweden|ST|1981|Malmö FF;Ajax;Juventus;Inter;Barcelona;Milan;Paris Saint-Germain;Manchester United;LA Galaxy;Milan
Henrik Larsson|Sweden|ST|1971|Helsingborg;Feyenoord;Celtic;Barcelona;Manchester United;Helsingborg
Alexander Isak|Sweden|ST|1999|AIK;Borussia Dortmund;Willem II;Real Sociedad;Newcastle United
Dejan Kulusevski|Sweden|RW|2000|Atalanta;Parma;Juventus;Tottenham
Erling Haaland|Norway|ST|2000|Bryne;Molde;Red Bull Salzburg;Borussia Dortmund;Manchester City
Ole Gunnar Solskjær|Norway|ST|1973|Molde;Manchester United
Martin Ødegaard|Norway|AM|1998|Strømsgodset;Real Madrid;Heerenveen;Vitesse;Real Sociedad;Arsenal
Christian Eriksen|Denmark|AM|1992|Ajax;Tottenham;Inter;Brentford;Manchester United
Peter Schmeichel|Denmark|GK|1963|Brøndby;Manchester United;Sporting CP;Aston Villa;Manchester City
Rasmus Højlund|Denmark|ST|2003|Copenhagen;Sturm Graz;Atalanta;Manchester United;Napoli
Michael Laudrup|Denmark|AM|1964|Brøndby;Lazio;Juventus;Barcelona;Real Madrid;Ajax
Brian Laudrup|Denmark|AM|1969|Brøndby;Bayer Leverkusen;Bayern Munich;Fiorentina;Milan;Rangers;Chelsea;Ajax
Andriy Shevchenko|Ukraine|ST|1976|Dynamo Kyiv;Milan;Chelsea;Dynamo Kyiv
Oleksandr Zinchenko|Ukraine|LB|1996|Ufa;Manchester City;PSV;Arsenal
Robert Lewandowski|Poland|ST|1988|Znicz Pruszków;Lech Poznań;Borussia Dortmund;Bayern Munich;Barcelona
Wojciech Szczęsny|Poland|GK|1990|Arsenal;Roma;Juventus;Barcelona
Piotr Zieliński|Poland|CM|1994|Udinese;Empoli;Napoli;Inter
Luka Modrić|Croatia|CM|1985|Dinamo Zagreb;Tottenham;Real Madrid
Ivan Rakitić|Croatia|CM|1988|Basel;Schalke 04;Sevilla;Barcelona;Sevilla
Mario Mandžukić|Croatia|ST|1986|Dinamo Zagreb;Wolfsburg;Bayern Munich;Atlético Madrid;Juventus;Milan
Ivan Perišić|Croatia|LW|1989|Club Brugge;Borussia Dortmund;Wolfsburg;Inter;Bayern Munich;Tottenham
Mateo Kovačić|Croatia|CM|1994|Dinamo Zagreb;Inter;Real Madrid;Chelsea;Manchester City
Marcelo Brozović|Croatia|DM|1992|Dinamo Zagreb;Inter;Al Nassr
Joško Gvardiol|Croatia|CB|2002|Dinamo Zagreb;RB Leipzig;Manchester City
Davor Šuker|Croatia|ST|1968|Osijek;Dinamo Zagreb;Sevilla;Real Madrid;Arsenal;West Ham
Petr Čech|Czech Republic|GK|1982|Blšany;Sparta Prague;Rennes;Chelsea;Arsenal
Pavel Nedvěd|Czech Republic|AM|1972|Sparta Prague;Lazio;Juventus
Tomáš Rosický|Czech Republic|AM|1980|Sparta Prague;Borussia Dortmund;Arsenal;Sparta Prague
Patrik Schick|Czech Republic|ST|1996|Sparta Prague;Sampdoria;Roma;RB Leipzig;Bayer Leverkusen
Jan Oblak|Slovenia|GK|1993|Olimpija Ljubljana;Benfica;Atlético Madrid
Granit Xhaka|Switzerland|CM|1992|Basel;Borussia Mönchengladbach;Arsenal;Bayer Leverkusen;Sunderland
Xherdan Shaqiri|Switzerland|RW|1991|Basel;Bayern Munich;Inter;Stoke City;Liverpool;Lyon;Chicago Fire
Yann Sommer|Switzerland|GK|1988|Basel;Borussia Mönchengladbach;Bayern Munich;Inter
Manuel Akanji|Switzerland|CB|1995|Basel;Borussia Dortmund;Manchester City
Nemanja Vidić|Serbia|CB|1981|Red Star Belgrade;Spartak Moscow;Manchester United;Inter
Branislav Ivanović|Serbia|RB|1984|OFK Beograd;Lokomotiv Moscow;Chelsea;Zenit
Dušan Tadić|Serbia|AM|1988|Vojvodina;Groningen;Twente;Southampton;Ajax;Fenerbahçe
Sergej Milinković-Savić|Serbia|CM|1995|Vojvodina;Genk;Lazio;Al Hilal
Dušan Vlahović|Serbia|ST|2000|Partizan;Fiorentina;Juventus
Aleksandar Mitrović|Serbia|ST|1994|Partizan;Anderlecht;Newcastle United;Fulham;Al Hilal
Edin Džeko|Bosnia and Herzegovina|ST|1986|Željezničar;Teplice;Wolfsburg;Manchester City;Roma;Inter;Fenerbahçe
Miralem Pjanić|Bosnia and Herzegovina|CM|1990|Metz;Lyon;Roma;Juventus;Barcelona;Beşiktaş
Hristo Stoichkov|Bulgaria|ST|1966|CSKA Sofia;Barcelona;Parma;Barcelona;Al Nassr;Chicago Fire
Dimitar Berbatov|Bulgaria|ST|1981|CSKA Sofia;Bayer Leverkusen;Tottenham;Manchester United;Fulham;Monaco
Gheorghe Hagi|Romania|AM|1965|Steaua București;Real Madrid;Brescia;Barcelona;Galatasaray
Ferenc Puskás|Hungary|ST|1927|Honvéd;Real Madrid
Dominik Szoboszlai|Hungary|CM|2000|Red Bull Salzburg;RB Leipzig;Liverpool
Keylor Navas|Costa Rica|GK|1986|Saprissa;Albacete;Levante;Real Madrid;Paris Saint-Germain;Nottingham Forest
Shinji Kagawa|Japan|AM|1989|Cerezo Osaka;Borussia Dortmund;Manchester United;Borussia Dortmund
Keisuke Honda|Japan|AM|1986|Nagoya Grampus;VVV-Venlo;CSKA Moscow;Milan;Pachuca
Takefusa Kubo|Japan|RW|2001|FC Tokyo;Real Madrid;Mallorca;Villarreal;Getafe;Real Sociedad
Kaoru Mitoma|Japan|LW|1997|Kawasaki Frontale;Union SG;Brighton
Wataru Endo|Japan|DM|1993|Shonan Bellmare;Sint-Truiden;Stuttgart;Liverpool
Son Heung-min|South Korea|LW|1992|Hamburger SV;Bayer Leverkusen;Tottenham;Los Angeles FC
Park Ji-sung|South Korea|CM|1981|Kyoto Purple Sanga;PSV;Manchester United;Queens Park Rangers
Kim Min-jae|South Korea|CB|1996|Jeonbuk Hyundai Motors;Beijing Guoan;Fenerbahçe;Napoli;Bayern Munich
Lee Kang-in|South Korea|AM|2001|Valencia;Mallorca;Paris Saint-Germain
Tim Cahill|Australia|ST|1979|Millwall;Everton;New York Red Bulls;Shanghai Shenhua;Melbourne City
Harry Kewell|Australia|LW|1978|Leeds United;Liverpool;Galatasaray;Melbourne Heart
Clint Dempsey|USA|ST|1983|New England Revolution;Fulham;Tottenham;Seattle Sounders
Landon Donovan|USA|AM|1982|Bayer Leverkusen;San Jose Earthquakes;LA Galaxy;Everton
Christian Pulisic|USA|RW|1998|Borussia Dortmund;Chelsea;Milan
Weston McKennie|USA|CM|1998|Schalke 04;Juventus;Leeds United;Juventus
Tim Howard|USA|GK|1979|MetroStars;Manchester United;Everton;Colorado Rapids
Carlos Vela|Mexico|ST|1989|Guadalajara;Arsenal;Osasuna;Real Sociedad;Los Angeles FC
Javier Hernández|Mexico|ST|1988|Guadalajara;Manchester United;Real Madrid;Bayer Leverkusen;West Ham;LA Galaxy
Hirving Lozano|Mexico|RW|1995|Pachuca;PSV;Napoli;PSV
Rafael Márquez|Mexico|CB|1979|Atlas;Monaco;Barcelona;New York Red Bulls;León
Guillermo Ochoa|Mexico|GK|1985|América;Ajaccio;Málaga;Granada;Standard Liège;América
Ibrahima Konaté|France|CB|1999|Sochaux;RB Leipzig;Liverpool
Gabriel Magalhães|Brazil|CB|1997|Lille;Arsenal
James Milner|England|CM|1986|Leeds United;Newcastle United;Aston Villa;Manchester City;Liverpool;Brighton
Joe Hart|England|GK|1987|Shrewsbury Town;Manchester City;Birmingham City;Torino;West Ham;Tottenham;Celtic
Pablo Zabaleta|Argentina|RB|1985|San Lorenzo;Espanyol;Manchester City;West Ham
Samir Nasri|France|AM|1987|Marseille;Arsenal;Manchester City;Sevilla
Gaël Clichy|France|LB|1985|Cannes;Arsenal;Manchester City;İstanbul Başakşehir
Jesús Navas|Spain|RW|1985|Sevilla;Manchester City;Sevilla
Dele Alli|England|AM|1996|Milton Keynes Dons;Tottenham;Everton;Beşiktaş;Como
Eric Dier|England|CB|1994|Sporting CP;Tottenham;Bayern Munich
Ivan Toney|England|ST|1996|Newcastle United;Peterborough United;Brentford;Al Ahli
Kobbie Mainoo|England|CM|2005|Manchester United
Alejandro Garnacho|Argentina|LW|2004|Manchester United;Chelsea
Amad Diallo|Ivory Coast|RW|2002|Atalanta;Manchester United;Rangers;Sunderland;Manchester United
Diogo Dalot|Portugal|RB|1999|Porto;Manchester United;Milan;Manchester United
Rico Lewis|England|RB|2004|Manchester City
Matheus Nunes|Portugal|CM|1998|Estoril;Sporting CP;Wolves;Manchester City
Kalvin Phillips|England|DM|1995|Leeds United;Manchester City;West Ham;Ipswich Town
Curtis Jones|England|CM|2001|Liverpool
Harvey Elliott|England|AM|2003|Fulham;Liverpool
Miguel Almirón|Paraguay|AM|1994|Cerro Porteño;Lanús;Atlanta United;Newcastle United
Paolo Guerrero|Peru|ST|1984|Bayern Munich;Hamburger SV;Corinthians;Flamengo;Internacional
Jefferson Farfán|Peru|RW|1984|Alianza Lima;PSV;Schalke 04;Al Jazira;Lokomotiv Moscow
Enner Valencia|Ecuador|ST|1989|Emelec;Pachuca;West Ham;Everton;Tigres;Fenerbahçe
Piero Hincapié|Ecuador|CB|2002|Independiente del Valle;Talleres;Bayer Leverkusen
Wilfred Ndidi|Nigeria|DM|1996|Genk;Leicester City;Beşiktaş
Ismaïla Sarr|Senegal|RW|1998|Metz;Rennes;Watford;Marseille;Crystal Palace
Youssef En-Nesyri|Morocco|ST|1997|Málaga;Leganés;Sevilla;Fenerbahçe
Asamoah Gyan|Ghana|ST|1985|Udinese;Modena;Rennes;Sunderland;Al Ain;Shanghai SIPG
Victor Lindelöf|Sweden|CB|1994|Västerås SK;Benfica;Manchester United;Aston Villa
Pierre-Emile Højbjerg|Denmark|DM|1995|Bayern Munich;Augsburg;Southampton;Tottenham;Marseille
Kasper Schmeichel|Denmark|GK|1986|Manchester City;Notts County;Leicester City;Nice;Anderlecht;Celtic
Andriy Yarmolenko|Ukraine|RW|1989|Dynamo Kyiv;Borussia Dortmund;West Ham;Al Ain;Dynamo Kyiv
Jakub Błaszczykowski|Poland|RM|1985|Wisła Kraków;Borussia Dortmund;Fiorentina;Wolfsburg
Josip Iličić|Slovenia|AM|1988|Palermo;Fiorentina;Atalanta;Maribor
Ricardo Rodríguez|Switzerland|LB|1992|Zürich;Wolfsburg;Milan;Torino
Breel Embolo|Switzerland|ST|1997|Basel;Schalke 04;Borussia Mönchengladbach;Monaco;Rennes
Siniša Mihajlović|Serbia|CB|1969|Vojvodina;Red Star Belgrade;Roma;Sampdoria;Lazio;Inter
Dejan Stanković|Serbia|CM|1978|Red Star Belgrade;Lazio;Inter
Luka Jović|Serbia|ST|1997|Red Star Belgrade;Benfica;Eintracht Frankfurt;Real Madrid;Fiorentina;Milan
Asmir Begović|Bosnia and Herzegovina|GK|1987|Portsmouth;Stoke City;Chelsea;Bournemouth;Everton
Zvonimir Boban|Croatia|AM|1968|Dinamo Zagreb;Bari;Milan;Celta Vigo
Robert Prosinečki|Croatia|CM|1969|Dinamo Zagreb;Red Star Belgrade;Real Madrid;Barcelona;Sevilla
Alen Bokšić|Croatia|ST|1970|Hajduk Split;Cannes;Marseille;Lazio;Juventus;Middlesbrough
Vladimír Šmicer|Czech Republic|AM|1973|Slavia Prague;Lens;Liverpool;Bordeaux
Karel Poborský|Czech Republic|RW|1972|Slavia Prague;Manchester United;Benfica;Lazio;Sparta Prague
Tomáš Vaclík|Czech Republic|GK|1989|Sparta Prague;Basel;Sevilla;Olympiacos;New England Revolution
Hidetoshi Nakata|Japan|AM|1977|Bellmare Hiratsuka;Perugia;Roma;Parma;Bologna;Fiorentina;Bolton
Makoto Hasebe|Japan|DM|1984|Urawa Red Diamonds;Wolfsburg;Nürnberg;Eintracht Frankfurt
Sunil Chhetri|India|ST|1984|Mohun Bagan;Kansas City Wizards;Sporting CP B;Bengaluru
Mile Jedinak|Australia|DM|1984|Central Coast Mariners;Gençlerbirliği;Crystal Palace;Aston Villa
Aaron Mooy|Australia|CM|1990|Manchester City;Huddersfield Town;Brighton;Shanghai Port;Celtic
Mathew Ryan|Australia|GK|1992|Central Coast Mariners;Club Brugge;Valencia;Brighton;Arsenal;Copenhagen
Tyler Adams|USA|DM|1999|New York Red Bulls;RB Leipzig;Leeds United;Bournemouth
Gio Reyna|USA|AM|2002|Borussia Dortmund;Nottingham Forest;Borussia Dortmund
Brad Friedel|USA|GK|1971|Galatasaray;Columbus Crew;Liverpool;Blackburn Rovers;Aston Villa;Tottenham
Joel Campbell|Costa Rica|RW|1992|Saprissa;Arsenal;Lorient;Olympiacos;Villarreal;Sporting CP
Bryan Ruiz|Costa Rica|AM|1985|Alajuelense;Gent;Twente;Fulham;PSV;Santos
David Ospina|Colombia|GK|1988|Atlético Nacional;Nice;Arsenal;Napoli;Al Nassr
Yerry Mina|Colombia|CB|1994|Independiente Santa Fe;Palmeiras;Barcelona;Everton;Fiorentina
Jefferson Lerma|Colombia|DM|1994|Atlético Huila;Levante;Bournemouth;Crystal Palace
Diego Costa|Spain|ST|1988|Atlético Madrid;Chelsea;Atlético Madrid;Wolves;Botafogo
Saúl Ñíguez|Spain|CM|1994|Atlético Madrid;Chelsea;Sevilla;Atlético Madrid
Aymeric Laporte|Spain|CB|1994|Athletic Bilbao;Manchester City;Al Nassr
Pau Torres|Spain|CB|1997|Villarreal;Aston Villa
Marco Asensio|Spain|RW|1996|Mallorca;Real Madrid;Paris Saint-Germain;Aston Villa
Fabián Ruiz|Spain|CM|1996|Real Betis;Napoli;Paris Saint-Germain
Randal Kolo Muani|France|ST|1998|Nantes;Eintracht Frankfurt;Paris Saint-Germain;Juventus
Warren Zaïre-Emery|France|CM|2006|Paris Saint-Germain
Salomon Kalou|Ivory Coast|ST|1985|Feyenoord;Chelsea;Lille;Hertha Berlin;Botafogo
Sébastien Haller|Ivory Coast|ST|1994|Utrecht;Eintracht Frankfurt;West Ham;Ajax;Borussia Dortmund
Craig Bellamy|Wales|ST|1979|Norwich City;Newcastle United;Blackburn Rovers;Liverpool;West Ham;Manchester City;Cardiff City
Damien Duff|Ireland|LW|1979|Blackburn Rovers;Chelsea;Newcastle United;Fulham
John O'Shea|Ireland|CB|1981|Manchester United;Sunderland;Reading
Denis Law|Scotland|ST|1940|Huddersfield Town;Manchester City;Torino;Manchester United
John McGinn|Scotland|CM|1994|St Mirren;Hibernian;Aston Villa
Billy Gilmour|Scotland|CM|2001|Chelsea;Norwich City;Brighton;Napoli
Karl-Heinz Rummenigge|Germany|ST|1955|Bayern Munich;Inter;Servette
Jérôme Boateng|Germany|CB|1988|Hertha Berlin;Hamburg;Manchester City;Bayern Munich;Lyon
Niklas Süle|Germany|CB|1995|Hoffenheim;Bayern Munich;Borussia Dortmund
Bernd Leno|Germany|GK|1992|Stuttgart;Bayer Leverkusen;Arsenal;Fulham
Julian Brandt|Germany|AM|1996|Bayer Leverkusen;Borussia Dortmund
Niclas Füllkrug|Germany|ST|1993|Werder Bremen;Borussia Dortmund;West Ham
Gianluca Vialli|Italy|ST|1964|Cremonese;Sampdoria;Juventus;Chelsea
Roberto Mancini|Italy|ST|1964|Bologna;Sampdoria;Lazio;Leicester City
Luca Toni|Italy|ST|1977|Palermo;Fiorentina;Bayern Munich;Roma;Genoa;Juventus;Hellas Verona
Andrea Barzagli|Italy|CB|1981|Chievo;Palermo;Wolfsburg;Juventus
Giovanni Di Lorenzo|Italy|RB|1993|Reggina;Empoli;Napoli
Giacomo Raspadori|Italy|ST|2000|Sassuolo;Napoli;Atlético Madrid
Donyell Malen|Netherlands|ST|1999|Arsenal;PSV;Borussia Dortmund;Aston Villa
Charles De Ketelaere|Belgium|AM|2001|Club Brugge;Milan;Atalanta
Loïs Openda|Belgium|ST|2000|Club Brugge;Vitesse;Lens;RB Leipzig
Juan|Brazil|CB|1979|Bayer Leverkusen;Roma;Inter;Flamengo
Estêvão|Brazil|RW|2007|Palmeiras;Chelsea
Vítor Baía|Portugal|GK|1969|Porto;Barcelona
Simão|Portugal|LW|1979|Sporting CP;Barcelona;Benfica;Atlético Madrid;Espanyol
Paulo Futre|Portugal|LW|1966|Sporting CP;Porto;Atlético Madrid;Benfica;Milan
Luis Enrique|Spain|CM|1970|Sporting Gijón;Real Madrid;Barcelona
Emilio Butragueño|Spain|ST|1963|Real Madrid
Jean-Pierre Papin|France|ST|1963|Valenciennes;Club Brugge;Marseille;Milan;Bayern Munich;Bordeaux
Samuel Umtiti|France|CB|1993|Lyon;Barcelona;Lecce
Freddie Ljungberg|Sweden|RM|1977|Halmstad;Arsenal;West Ham;Seattle Sounders
Gheorghe Popescu|Romania|CB|1967|Universitatea Craiova;PSV;Tottenham;Barcelona;Galatasaray
Adrian Mutu|Romania|ST|1979|Dinamo București;Inter;Parma;Chelsea;Juventus;Fiorentina
Predrag Mijatović|Montenegro|ST|1969|Partizan;Valencia;Real Madrid;Fiorentina
Stevan Jovetić|Montenegro|ST|1989|Partizan;Fiorentina;Manchester City;Inter;Sevilla;Monaco
`.trim().split("\n").filter(Boolean);

const CONTINENT = {
  Brazil: "South America", Argentina: "South America", Uruguay: "South America", Chile: "South America",
  Colombia: "South America", Peru: "South America", Ecuador: "South America", Paraguay: "South America",
  Portugal: "Europe", Spain: "Europe", France: "Europe", England: "Europe", Wales: "Europe",
  Scotland: "Europe", "Northern Ireland": "Europe", Ireland: "Europe", Germany: "Europe", Italy: "Europe",
  Netherlands: "Europe", Belgium: "Europe", Sweden: "Europe", Norway: "Europe", Denmark: "Europe",
  Ukraine: "Europe", Poland: "Europe", Croatia: "Europe", "Czech Republic": "Europe", Slovenia: "Europe",
  Switzerland: "Europe", Serbia: "Europe", Montenegro: "Europe", "Bosnia and Herzegovina": "Europe",
  Bulgaria: "Europe", Romania: "Europe", Hungary: "Europe",
  "Ivory Coast": "Africa", Cameroon: "Africa", Nigeria: "Africa", Senegal: "Africa", Egypt: "Africa",
  Algeria: "Africa", Gabon: "Africa", Morocco: "Africa", Ghana: "Africa", Liberia: "Africa",
  Japan: "Asia", "South Korea": "Asia", India: "Asia", Australia: "Oceania",
  USA: "North America", Mexico: "North America", "Costa Rica": "North America",
};

const POSITION_LINE = {
  GK: "GK", CB: "DEF", LB: "DEF", RB: "DEF",
  DM: "MID", CM: "MID", AM: "MID", RM: "MID",
  LW: "ATT", RW: "ATT", ST: "ATT",
};

function slugify(name) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

const seen = new Map();
for (const row of RAW) {
  const [name, nationality, position, year, clubs] = row.split("|");
  const birthYear = Number(year);
  const key = `${slugify(name)}|${birthYear}|${nationality}`;
  if (seen.has(key)) continue;
  seen.set(key, {
    id: `${slugify(name)}-${birthYear}`,
    name,
    nationality,
    continent: CONTINENT[nationality] || "Other",
    position,
    line: POSITION_LINE[position] || "MID",
    birthYear,
    clubs: [...new Set(clubs.split(";").map((c) => c.trim()).filter(Boolean))],
  });
}

const outDir = join(__dirname, "..", "data");
mkdirSync(outDir, { recursive: true });
const outPath = join(outDir, "players.json");

// Preserve API sync fields (latest clubs + apiFootballId) when regenerating from RAW.
let priorById = new Map();
let priorMeta = {};
try {
  const prior = JSON.parse(readFileSync(outPath, "utf8"));
  priorById = new Map((prior.players ?? []).map((p) => [p.id, p]));
  priorMeta = {
    syncedAt: prior.syncedAt,
    syncSeason: prior.syncSeason,
  };
} catch {
  priorById = new Map();
}

const players = [...seen.values()].map((p, index) => {
  const prev = priorById.get(p.id);
  if (!prev) return { ...p, index };
  const merged = { ...p, index };
  if (Array.isArray(prev.clubs) && prev.clubs.length) merged.clubs = prev.clubs;
  if (prev.apiFootballId) merged.apiFootballId = prev.apiFootballId;
  return merged;
});

writeFileSync(
  outPath,
  JSON.stringify({
    generatedAt: new Date().toISOString(),
    ...priorMeta,
    source: priorById.size ? "generate+api-backup" : "generate",
    count: players.length,
    players,
  }),
);
console.log("Wrote " + players.length + " players -> " + outPath);
