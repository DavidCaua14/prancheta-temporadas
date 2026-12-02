/**
 * Nomes brasileiros para jogadores inventados (genéricos e jovens da base).
 * Sem imports com "@/": também roda no Node (scripts/tp/gerar-genericos.mjs).
 */

/** Elenco-molde de 24: 3 GOL, 4 ZAG, 2 LD, 2 LE, 3 VOL, 2 MC, 2 MEI, 2 PD, 2 PE, 2 ATA. */
export const MOLDE = ["GOL", "GOL", "GOL", "ZAG", "ZAG", "ZAG", "ZAG", "LD", "LD", "LE", "LE", "VOL", "VOL", "VOL", "MC", "MC", "MEI", "MEI", "PD", "PD", "PE", "PE", "ATA", "ATA"];

export const NOMES = ["Lucas", "Gabriel", "Matheus", "Pedro", "Rafael", "Gustavo", "Felipe", "Bruno", "Thiago", "Diego", "Rodrigo", "Vinícius", "Caio", "Leonardo", "Guilherme", "André", "Marcos", "Fábio", "Renan", "Igor", "Danilo", "Wesley", "Willian", "Jefferson", "Anderson", "Everton", "Alisson", "Kauã", "Ryan", "Davi", "João", "José", "Carlos", "Luan", "Yuri", "Victor", "Henrique", "Samuel", "Daniel", "Eduardo", "Ramon", "Wellington", "Cristiano", "Douglas", "Alan", "Erick", "Kaio", "Nathan", "Otávio", "Ruan", "Patrick", "Jonathan", "Maicon", "Robson", "Elias", "Moisés", "Arthur", "Breno", "Cauê", "Juan"];
export const SOBRENOMES = ["Silva", "Santos", "Oliveira", "Souza", "Lima", "Pereira", "Costa", "Ferreira", "Almeida", "Ribeiro", "Carvalho", "Gomes", "Martins", "Araújo", "Rocha", "Barbosa", "Melo", "Cardoso", "Teixeira", "Moreira", "Nascimento", "Mendes", "Freitas", "Cavalcante", "Dias", "Castro", "Campos", "Rezende", "Nunes", "Moura", "Batista", "Vieira", "Monteiro", "Pinheiro", "Farias", "Tavares", "Brito", "Fonseca", "Siqueira", "Macedo", "Sales", "Queiroz", "Bezerra", "Andrade", "Lopes", "Duarte", "Pires", "Assis"];
export const APELIDOS = ["Juninho", "Neto", "Bruninho", "Tiaguinho", "Pedrinho", "Léo", "Dudu", "Rafinha", "Gui", "Biel", "Kaká", "Toninho", "Zé Carlos", "Marquinhos", "Fabinho", "Didi", "Nenê", "Paulinho", "Robinho", "Edu", "Vitinho", "Luizinho", "Careca", "Pelezinho", "Tinga", "Baiano", "Pernambuco", "Bahia", "Cearense", "Potiguar", "Mineiro", "Gaúcho", "Paraíba", "Maranhão", "Goiano", "Capixaba"];

/** Nome novo (30% apelido, 70% nome + sobrenome), sem repetir os já usados. */
export function gerarNome(r: () => number, usados: Set<string> = new Set()): string {
  const pega = (l: string[]) => l[Math.floor(r() * l.length)];
  let nome = "";
  for (let t = 0; t < 50; t++) {
    nome = r() < 0.3 ? pega(APELIDOS) : `${pega(NOMES)} ${pega(SOBRENOMES)}`;
    if (!usados.has(nome)) break;
  }
  usados.add(nome);
  return nome;
}

/** Nomes hispânicos para genéricos de clubes estrangeiros (copas sul-americanas). */
export const NOMES_ES = ["Juan", "Santiago", "Matías", "Sebastián", "Nicolás", "Diego", "Martín", "Lucas", "Joaquín", "Facundo", "Agustín", "Franco", "Tomás", "Gonzalo", "Ignacio", "Emiliano", "Rodrigo", "Andrés", "Felipe", "Cristian", "Luis", "Carlos", "José", "Miguel", "Alejandro", "Daniel", "Esteban", "Kevin", "Brayan", "Jhon", "Wilmer", "Óscar", "Héctor", "Ramiro", "Bruno", "Maximiliano"];
export const SOBRENOMES_ES = ["González", "Rodríguez", "Gómez", "Fernández", "López", "Díaz", "Martínez", "Pérez", "García", "Sánchez", "Romero", "Sosa", "Álvarez", "Torres", "Ruiz", "Ramírez", "Flores", "Acosta", "Benítez", "Medina", "Herrera", "Suárez", "Aguirre", "Giménez", "Gutiérrez", "Pereyra", "Rojas", "Molina", "Castro", "Ortiz", "Silva", "Núñez", "Vargas", "Cabrera", "Ríos", "Morales", "Correa", "Paredes", "Villalba", "Quintero"];
