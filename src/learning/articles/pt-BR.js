export default [
  {
    "id": "combat-intro",
    "title": "Até onde a espada e a arma de fogo alcançam",
    "source": "## Acerte o primeiro golpe {#learn}\n\nVire para o inimigo e dê um golpe de espada. Se errar, chegue um pouco mais perto e tente de novo. Um acerto já basta para cumprir o objetivo desta prática.\n\nA espada alcança inimigos próximos, à sua frente. Se você trocar para a arma de fogo, dá para acertar um inimigo do outro lado do corredor. Na próxima prática, dê um passo para trás a partir de onde usou a espada e veja se o disparo ainda acerta.\n\n## Troque de arma na prática {#try}\n\nNa [prática de controles básicos](lesson:basic), os objetivos aparecem nesta ordem: andar, dar um arranque, acertar com a espada, trocar de arma e acertar um disparo. Quando o ataque fizer o inimigo perder HP, o jogo avisa que você acertou. Se esquecer algum botão, confira as instruções da prática ou os [controles básicos](article:basic-controls#move).\n\nA EXP que você ganha aqui fica na prática. Para tentar o mesmo objetivo outra vez, escolha a opção de reiniciar a prática no menu de pausa.",
    "search": [
      "ataque",
      "espada",
      "arma de fogo",
      "trocar de arma",
      "errar um golpe",
      "controles básicos"
    ],
    "sourceRevision": "65f85c03e02ecc6a683ae7ba366cd7fe8f5a9d5e14d48da9e968a396abe829a4"
  },
  {
    "id": "combat-use",
    "title": "Encontre um ponto de onde dá para atirar",
    "source": "## Libere a linha de tiro {#learn}\n\nO inimigo está logo ali, mas você atira e o HP dele continua igual. Imagine uma linha reta entre o personagem e o inimigo. Essa é a linha de tiro. Se houver uma parede no meio, desloque-se para o lado até encontrar uma linha livre.\n\nSe encontrar vários inimigos em um corredor estreito, preste atenção no espaço à frente. Em uma área aberta, se eles ficarem próximos e à sua frente, dá para acertar vários com um golpe de espada. Com a arma de fogo, você mira e acerta um por vez.\n\n## Atire pelo lado da parede {#try}\n\n[Teste a linha de tiro](lesson:combat-use). Com a parede entre vocês, mire no inimigo e dispare. Passe pelo lado até encontrar um corredor aberto, vire para o inimigo e atire de novo. Procure um ponto de onde você consiga tirar HP sem ter de chegar perto demais.\n\nSe o caminho estiver livre e o tiro ainda errar, veja para onde o personagem está virado. Mire no inimigo e pare por um instante para observar o resultado do próximo disparo.",
    "search": [
      "linha de tiro",
      "parede",
      "mira",
      "posição",
      "corredor",
      "vários inimigos"
    ],
    "sourceRevision": "01ec3fb5f245fd67f3f70fba3f1a3b880c1e34d842831351bdad89a70eda4cfe"
  },
  {
    "id": "combat-analysis",
    "title": "Estime o dano antes de atirar",
    "source": "## O que a distância muda? {#try}\n\n[Compare um disparo de perto e outro de longe](lesson:combat-analysis). O personagem e o inimigo estão no nível 1. Em um corredor sem paredes entre vocês, dê um disparo a 2 casas de distância e outro a 8 casas. Antes de cada tiro, estime quanto HP o inimigo vai perder. Nos dois casos, ele começa com o HP cheio.\n\nNessas condições, o inimigo perde de 5 a 8 HP de perto e de 1 a 2 HP de longe. Se repetir o disparo do mesmo lugar, o valor pode mudar. Um tiro a cada distância não basta para descobrir o dano máximo.\n\n## Descarte as casas decimais no fim {#learn}\n\nAo atirar contra um inimigo do mesmo nível, subtraímos do ataque a metade da defesa do inimigo. Depois multiplicamos o resultado por um fator de distância e outro aleatório. No nível 1, o ataque do personagem vale 10 e a defesa do inimigo vale 5. A subtração dá 7,5. O fator de distância da arma de fogo é 0,9 a 2 casas e 0,3 a 8. O fator aleatório varia de 0,8 a 1,2. Só depois de fazer todas as multiplicações é que descartamos a parte decimal.\n\nA 10 casas do mesmo inimigo, o fator de distância é 0,1. Mesmo com o fator aleatório máximo, 7,5 × 0,1 × 1,2 dá 0,9. O inimigo pode estar no alcance com a linha de tiro livre, mas o HP não cai.\n\nSe você trocar de inimigo, a defesa e a diferença de nível também podem mudar. Para observar o efeito da distância, mantenha a arma e o inimigo e mude só o ponto de onde atira.\n\nNa batalha, COMBO conta os acertos em sequência e TOTAL DAMAGE soma o dano causado nessa sequência. Um acerto sem dano do mesmo lado só aumenta a contagem. Um acerto sem dano do outro lado deixa o combo como está. Quando o outro lado causa dano, a contagem dele começa em um. Ao acabar o tempo, a contagem e o total voltam a zero e a indicação desaparece.",
    "search": [
      "dano",
      "distância",
      "atenuação",
      "multiplicador",
      "ataque",
      "defesa",
      "aleatório",
      "parte inteira",
      "COMBO",
      "TOTAL DAMAGE",
      "dano total",
      "dano acumulado",
      "dano zero"
    ],
    "sourceRevision": "b409dc91a49ddf51d4539bb853c5a388d544da6cc397eee790fd4601fe6c2c98"
  },
  {
    "id": "power-intro",
    "title": "Um bilhão num piscar de olhos",
    "source": "Quando o poder de combate ganhar uma fileira de zeros, experimente mudar a roupa do número. Em [Mudar o formato do nível 71](lesson:power-intro), você pode ver o mesmo valor escrito de vários jeitos.\n\n## Outra forma de ler os zeros {#learn}\n1,000,000,000 J, 10億 J e 1.00×10⁹ J representam o poder de combate do nível 71. Na primeira forma, as vírgulas separam grupos de três algarismos a partir da direita. No formato japonês, cada 億 vale cem milhões. Dez dessas unidades somam um bilhão.\n\n1.00×10⁹ se lê «um vezes dez elevado à nona potência». O 9 no alto é o expoente. Nesse caso, ele indica que multiplicamos 1 por 10 nove vezes. Um 1 seguido de nove zeros cabe, assim, em bem menos espaço.\n\n## Veja o valor durante a aventura {#try}\nPause a aventura e abra Personagem para ver o poder de combate calculado com base no seu nível. No nível 1, aparece 100 J. J é a unidade que o jogo usa para exibir o poder de combate. O dano é calculado à parte com valores como ataque, defesa e arma.\n\nMudar o formato durante a prática mantém o nível e o poder de combate. Selecione o formato japonês para achar «10億» e volte à notação científica para ver o 9 no alto.",
    "search": [
      "poder de combate",
      "algarismo",
      "separador de milhares",
      "um bilhão",
      "base dez",
      "expoente",
      "J"
    ],
    "sourceRevision": "cc54dc8eb72cdac295c523263abfdd4c3b5a14172c6385330b844882e10f1666"
  },
  {
    "id": "power-use",
    "title": "Quando entra a notação científica",
    "source": "Ao selecionar a notação científica para o poder de combate do nível 70, você vê 794,328,235 J. Mude para o nível 71 e um 9 pequeno aparece no alto.\n\n## Onde o formato muda {#learn}\nCom a notação científica, o jogo passa a exibir valores como 1.00×10⁹ J a partir de um bilhão. O 1.00 à esquerda é o coeficiente. Multiplicamos esse valor pelo 10⁹ à direita. Por exemplo, 2,5×10⁹ vale duas vezes e meia um bilhão, ou seja, dois bilhões e meio.\n\nO formato K/M/B/T e as unidades japonesas também encurtam números grandes. B representa um bilhão, T representa um trilhão, e 1 B vale o mesmo que 10億. As abreviações de origem inglesa mudam a cada multiplicação por mil. Já as unidades japonesas 万, 億 e 兆 mudam a cada multiplicação por dez mil.\n\nNo formato “Estilo de jogo para celular”, 10¹² aparece como “1T J”, e 10¹⁵, mil vezes maior, como “1aa J”. Depois de T, o sufixo muda para aa, ab e assim por diante a cada multiplicação por mil. O J no final acompanha o poder de combate exibido pelo jogo.\n\n## Escolha um jeito de ler {#try}\nEm [Comparar os níveis 70 e 71](lesson:power-use), deixe a notação científica selecionada e troque o nível. Ela ajuda quando fica difícil contar os algarismos. O formato japonês é prático para quem já lê unidades como 億 e 兆. Se for compartilhar um valor, veja qual formato a outra pessoa costuma ler.\n\nNa notação logarítmica do jogo, o mesmo nível 71 aparece como e9 J. O e no início identifica esse formato. O 9 é o logaritmo na base 10 do poder de combate, que vale 10⁹ J.",
    "search": [
      "poder de combate",
      "notação científica",
      "coeficiente",
      "expoente",
      "logaritmo",
      "K/M/B/T",
      "unidades japonesas",
      "limiar",
      "Estilo de jogo para celular",
      "notação de jogo para celular",
      "1aa"
    ],
    "sourceRevision": "134e0aa9d0021098e868f84e31aebdc9e43d4c78c8a7653adc6f0df0c7a49d74"
  },
  {
    "id": "power-analysis",
    "title": "Dá para recuperar o número antes de abreviar?",
    "source": "1,231×10¹⁵ e 1,234×10¹⁵ são dois valores que o jogo mostra como 1.23×10¹⁵ na notação científica. Eles ajudam a entender o que acontece no arredondamento.\n\n## O intervalo por trás do coeficiente arredondado {#learn}\nEm notação científica, um número positivo é um coeficiente de 1 inclusive a 10 exclusive, multiplicado por uma potência inteira de 10. O jogo mostra duas casas decimais no coeficiente. Mantendo o expoente 15 e arredondando em base dez, todo coeficiente a partir de 1,225 e abaixo de 1,235 aparece como 1.23. A leitura permite encontrar um intervalo para o valor original. O jogo calcula com ponto flutuante binário, por isso também precisamos contar com o erro nos valores exatamente nos limites.\n\nPara saber quantos algarismos um inteiro positivo tem em base dez, compare-o com as potências de 10. De 10ⁿ inclusive a 10ⁿ⁺¹ exclusive, todo inteiro tem n+1 algarismos, da posição de 10ⁿ até a das unidades. Por exemplo, 10⁹ tem dez algarismos: um 1 e nove zeros.\n\n## A passagem de 512 para 513 algarismos {#try}\nEm [Conferir o limite da exibição](lesson:power-analysis), compare os níveis 5100 e 5101. No nível 5100, o poder de combate é pelo menos 10⁵¹¹ e fica abaixo de 10⁵¹². A parte inteira tem 512 algarismos. No nível 5101, o poder de combate chega a 10⁵¹² e tem 513. Use o expoente para estimar a quantidade de algarismos e mude a exibição para conferir.\n\nNo formato comum, com vírgulas, o jogo abrevia números com mais de 512 algarismos. No nível 5101 ele mostra «1×9[512]». O 512 entre colchetes é o total de algarismos decimais menos um. A contagem de caracteres, incluindo as vírgulas, e o espaço na tela de detalhes do personagem são outros limites. Se faltar espaço na tela, até números com 512 algarismos ou menos ficam abreviados.\n\nNesse tamanho, a exibição com vírgulas usa cerca de 15 algarismos iniciais para montar um valor aproximado. O expoente ajuda a ter uma ideia da escala. Se precisar distinguir diferenças pequenas, consulte o valor antes de arredondar.",
    "search": [
      "poder de combate",
      "arredondamento",
      "erro",
      "algarismos significativos",
      "coeficiente",
      "ponto flutuante",
      "512 algarismos",
      "513 algarismos",
      "abreviação"
    ],
    "sourceRevision": "6e2c1f49d13bd07451c1954867d925e692d0391234f536b91c8910c9a5e6bff3"
  },
  {
    "id": "eq-intro",
    "title": "Dois tons: qual fica mais baixo?",
    "source": "## Compare dois sons curtos {#try}\n\nSe quiser ouvir, abaixe o volume do dispositivo antes de tocar o som. Pare se ele incomodar. Também dá para comparar só pelos números na tela, sem tocar o som.\n\nUm tom mais grave e outro mais agudo soam juntos. Compare o som original com o som depois de atenuar o tom agudo. Os dois tons continuam presentes. Se for difícil separar um do outro, veja os valores do grave e do agudo um de cada vez.\n\n[Compare os dois tons](lesson:eq-intro)\n\n## Um controle para equilibrar o som {#learn}\n\nChamamos de frequência o número de vezes que uma vibração se repete a cada segundo. A unidade é o hertz (Hz). Aqui os dois tons são de 700 Hz e 1.000 Hz. Ao atenuar a região de 1.000 Hz, o grave pode ficar mais fácil de ouvir, embora o som de partida seja o mesmo.\n\nO equalizador (EQ) ajusta a intensidade do som de acordo com a frequência. No Reprodutor de música, ele fica na aba Som. Se a voz de uma música soar abafada, experimente atenuar um pouco a faixa que atrapalha e ouça de novo antes de subir o volume geral.\n\n[Ajustes de som do reprodutor](article:music#effects)",
    "search": [
      "equalizador",
      "frequência",
      "hertz",
      "qualidade do som",
      "grave",
      "agudo",
      "escuta",
      "EQ",
      "Hz"
    ],
    "sourceRevision": "6302e54946ed718c40530038d7776515c8e529550b417183c34f43b067db7d25"
  },
  {
    "id": "eq-use",
    "title": "E se o tom vizinho também baixar?",
    "source": "## Escolha a faixa que o EQ afeta {#learn}\n\nVocê quer atenuar a região dos 1.000 Hz, mas gostaria de preservar o tom vizinho de 700 Hz. Além de decidir quanto atenuar, dá para escolher que faixa de frequências será afetada.\n\nUm filtro de pico reforça ou atenua parte do som ao redor de uma frequência central. Nesta prática, o centro fica em 1.000 Hz e o ganho nessa frequência fica em −6 decibéis (dB). Um Q maior estreita a faixa e mexe menos com os tons afastados do centro. Para ajustar uma região mais ampla de uma só vez, use um Q menor.\n\n## Acompanhe o que muda em 700 Hz {#try}\n\nSe for ouvir, abaixe o volume do dispositivo antes de reproduzir. Você também pode só comparar os valores. Use o mesmo som curto com a faixa estreita e com a faixa larga. Confira se o componente de 1.000 Hz diminuiu nos dois casos. Depois veja quanto do componente de 700 Hz ficou em cada um.\n\nNessas condições, a faixa estreita preserva mais do componente de 700 Hz. O som que agrada mais depende da música e de quem ouve. A pergunta da prática se resolve comparando os valores de 700 Hz.\n\n[Compare as larguras de faixa](lesson:eq-use)",
    "search": [
      "faixa",
      "filtro de pico",
      "frequência central",
      "ganho",
      "largura de banda",
      "equalizador",
      "Q",
      "EQ"
    ],
    "sourceRevision": "c4676dc6d88df92d6e0891d47ce34df3406dc7d907526334ea1fc29c8dc9be6d"
  },
  {
    "id": "eq-analysis",
    "title": "Meça na onda quanto o EQ alterou o som",
    "source": "## Isole a amplitude de uma frequência {#learn}\n\nAo ajustar 1.000 Hz para −6 dB, o componente de 1.000 Hz fica com cerca de 0,50 vez a amplitude original. Como ele se soma ao componente de 700 Hz, o pico da onda inteira pode ficar em outro valor.\n\nVamos separar os componentes de 700 Hz e 1.000 Hz de um som sintético de um segundo, com janelas de medição de mesma duração. A janela precisa conter um número inteiro de ciclos da frequência que estamos medindo. Para N amostras x[n], o ângulo é θₙ = 2πfn/Fₛ, em que f é a frequência de interesse e Fₛ é a taxa de amostragem. Chamamos de C a soma dos produtos de x[n] por cos θₙ e de S a soma dos produtos de x[n] por sin θₙ. A amplitude A(f) é (2/N) × √(C² + S²).\n\nSe B for a amplitude com EQ e A a amplitude sem EQ, a variação é 20 × log₁₀(B/A) dB. Com A igual a zero, a razão fica indefinida. Quando A é positiva e B vale zero, não há valor finito em dB. Em 0,50 segundo do trecho estável a 48 kHz, há 24.000 amostras. Nesse intervalo cabem 350 ciclos de 700 Hz e 500 ciclos de 1.000 Hz. Se os ciclos não couberem inteiros na janela, componentes próximos podem se misturar e a medida perde precisão.\n\n## Confira a previsão com a medida {#try}\n\nDá para medir com o som desligado. Se também quiser ouvir, abaixe o volume do dispositivo antes de reproduzir. Mantenha o centro em 1.000 Hz e o ganho em −6 dB e mude só o Q. A previsão é que a razão de amplitudes em 1.000 Hz continue perto de 0,50 e que, em 700 Hz, a faixa estreita dê um valor mais perto de 1.\n\nCompare as duas previsões com as medidas na tela. Os dB desta prática expressam uma razão entre amplitudes digitais na mesma frequência. A pressão sonora perto do ouvido e a intensidade com que uma música é percebida pedem outras medições e condições.\n\n[Meça a amplitude de cada frequência](lesson:eq-analysis)",
    "search": [
      "razão de amplitudes",
      "resposta em frequência",
      "janela",
      "taxa de amostragem",
      "decibéis",
      "logaritmo de base dez",
      "espectro",
      "dB",
      "EQ"
    ],
    "sourceRevision": "f587379ff5f7bab677d53c69f724464735d3f3b23b0f611cddfa519eb4c6e8ee"
  },
  {
    "id": "maze-intro",
    "title": "Crie aquele labirinto de novo",
    "source": "Lembra onde ficava aquele beco sem saída? Gere o mapa de novo e veja se a parede aparece no mesmo lugar.\n\n## Refaça o labirinto {#try}\nGere um labirinto de 15 casas de cada lado com a semente 27. Escolha uma curva do corredor para guardar na memória e repita o processo com a mesma semente. Antes de comparar os dois mapas, tente adivinhar onde a curva vai aparecer.\n[Crie o mesmo labirinto](lesson:maze-intro)\n\n## De onde saem os caminhos {#learn}\nO jogo usa uma sequência de números para escolher por onde abrir o próximo trecho de corredor. A semente é o valor com que ele começa a gerar essa sequência. Na prática, repetir a semente, o método e o tamanho do mapa faz as paredes e os caminhos voltarem aos mesmos lugares.\nPara reproduzir um terreno na aventura, anote a semente, o tipo de geração, o tamanho e os mods que estavam ativos. [Geração avançada do Jogo livre](article:free-play#generation)",
    "search": [
      "semente",
      "números aleatórios",
      "recriar labirinto",
      "reproduzir terreno",
      "gerar mapa",
      "repetir mapa"
    ],
    "sourceRevision": "7b8a7ced6a28e4211012bf3845b814c64abbae340e5337b219233b8d40baa617"
  },
  {
    "id": "maze-use",
    "title": "A mesma área, outro caminho",
    "source": "Dois labirintos com os mesmos pontos de partida e chegada. Se você precisa chegar logo, contar as casas onde dá para entrar já ajuda a escolher a rota mais curta?\n\n## Mude uma condição por vez {#learn}\nOs mapas têm 15 casas de cada lado. Deixe o método e o tamanho como estão e mude apenas a semente, de 27 para 28. O total de casas acessíveis inclui o ponto de partida e todas as casas a que se pode chegar dali. A menor distância é o mínimo de movimentos até a chegada. Ir para a casa logo acima, abaixo, à esquerda ou à direita conta como um movimento. A posição das paredes pode mudar o caminho mesmo que a área acessível seja igual.\nVocê avista a estação do outro lado do rio. Parece logo ali, mas é preciso ir até a ponte para atravessar. No labirinto, uma chegada atrás da parede também pode exigir uma volta até encontrar uma abertura.\n\n## Compare a área alcançável e a distância {#try}\nGere um labirinto com a semente 27 e outro com a semente 28. Compare quanto do mapa dá para alcançar partindo do mesmo ponto e quantos movimentos são necessários para chegar ao mesmo destino. Depois de escolher o trajeto mais curto, procure nos mapas a curva onde o caminho começa a dar a volta.\n[Compare os dois labirintos](lesson:maze-use)",
    "search": [
      "comparar labirintos",
      "área alcançável",
      "casas acessíveis",
      "menor distância",
      "semente 27",
      "semente 28",
      "volta"
    ],
    "sourceRevision": "bec2aa4d78b45bf15dc0b2c9981d7aecee2197f03f377e2376bf300fe792d747"
  },
  {
    "id": "maze-analysis",
    "title": "Conte a distância no labirinto passo a passo",
    "source": "Marque o ponto de partida com 0 e as casas a um movimento de distância com 1. Continue com 2, 3 e assim por diante, sempre nas casas que ainda não têm número. O número na chegada é a menor distância.\n\n## Como funciona a busca em largura {#learn}\nCada casa por onde se pode passar vira um vértice. Ligamos por uma aresta os vértices de casas vizinhas acima, abaixo, à esquerda ou à direita. Cada aresta custa 1 para atravessar. Nesse grafo, a busca em largura (BFS) coloca as casas recém-descobertas no fim da fila e examina uma de cada vez, a partir do início.\nAs casas saem da fila em ordem de distância. Se encontramos uma vizinha a partir de uma casa a distância d, marcamos essa vizinha com d+1. Se houvesse um caminho mais curto, a penúltima casa desse caminho teria sido examinada antes, e a vizinha já teria um número. Por isso o primeiro número marca a menor distância.\nCom listas de adjacência, sendo V o número de vértices e E o de arestas, o tempo da busca no pior caso é O(V+E). Na grade do jogo, também reservamos primeiro um campo de distância para cada casa. Se as arestas têm custos diferentes, comparamos os caminhos pela soma dos custos.\n\n## Dá para alcançar uma casa na diagonal? {#try}\nEm um tabuleiro de 2×2, a partida fica no canto superior esquerdo e a chegada no inferior direito. As outras duas casas são paredes. Antes de executar a busca, preveja se dá para chegar usando só as quatro direções. A prática mede movimentos entre casas. Na aventura, o tempo real também depende da velocidade e de como você anda.\n[Veja o que acontece na diagonal](lesson:maze-analysis)",
    "search": [
      "busca em largura",
      "BFS",
      "grafo",
      "vértice",
      "aresta",
      "caminho mais curto",
      "quatro vizinhos",
      "diagonal",
      "menor distância"
    ],
    "sourceRevision": "2c35b7496589060867c8456aec8a138991c2467fcc0ff3fe30521d5298497862"
  },
  {
    "id": "growth-intro",
    "title": "Os dois orbes que ficam depois da luta",
    "source": "## O orbe azul vem até você {#learn}\n\nDepois de vencer um inimigo, pare um instante. Logo, os orbes azuis de EXP são atraídos até o personagem. EXP significa experiência. Com experiência suficiente, você sobe de nível e ganha força no ataque e na defesa.\n\nAo ver um orbe verde de recuperação de HP, vá ao encontro dele. Chegue perto para recolhê-lo e recuperar parte do HP. Os inimigos continuam se movendo enquanto você vai buscar o orbe. Dê uma olhada ao redor antes de sair andando.\n\n## Compare o movimento dos orbes {#try}\n\nNa [Prática de controles básicos](lesson:basic), os objetivos de recolher os dois tipos de orbe aparecem depois dos ataques. Espere um pouco na tarefa dos orbes de EXP. Já na dos orbes de recuperação de HP, aproxime-se. Quando o orbe sumir, veja o que mudou no EXP ou no HP na tela.\n\nDepois de evoluir no jogo principal, confira o nível e o HP em Personagem, no menu de pausa. [Armas e evolução](article:combat#growth)",
    "search": [
      "evolução",
      "nível",
      "orbe de EXP",
      "orbe de recuperação de HP",
      "cura",
      "controles básicos"
    ],
    "sourceRevision": "ba8e42e5ec7ea062487b14ee39b1a2764447442a77700f3cfee6024df2fba0d5"
  },
  {
    "id": "growth-use",
    "title": "Qual inimigo enfrentar agora?",
    "source": "## Compare seu nível com o do inimigo {#learn}\n\nUm inimigo comum do seu nível rende 150 EXP. Se ele estiver um nível acima, rende 300. Se estiver um nível abaixo, são 100. Até o mesmo inimigo pode render outro valor depois que você subir de nível.\n\nUm chefe rende o dobro do EXP de um inimigo comum do mesmo nível. Para juntar EXP rápido enfrentando oponentes mais fortes, confira quanto HP você tem e o caminho até eles. Num espaço aberto, talvez seja mais fácil buscar orbes de recuperação de HP e se recompor do que num corredor estreito.\n\n## Mude uma condição de cada vez {#try}\n\nPrimeiro compare um inimigo comum e um chefe do mesmo nível. Depois, compare só inimigos comuns, variando a diferença de nível entre eles e o personagem. [Comparar EXP por inimigo](lesson:growth-use)\n\nMesmo que dois inimigos rendam o mesmo EXP, você pode gastar mais tempo desviando dos ataques anunciados de um chefe ou indo buscar cura. Use a recompensa como um dos critérios para escolher quem enfrentar na próxima aventura.",
    "search": [
      "evolução",
      "diferença de nível",
      "EXP",
      "experiência",
      "chefe",
      "cura",
      "recompensa"
    ],
    "practice": {
      "cases": [
        "Inimigo comum do mesmo nível",
        "Chefe do mesmo nível",
        "Inimigo comum 1 nível acima",
        "Inimigo comum 1 nível abaixo"
      ],
      "fields": [
        "Nível do personagem",
        "Nível do inimigo",
        "EXP"
      ],
      "question": "Quanto EXP rende um chefe em relação a um inimigo comum do mesmo nível?",
      "choices": [
        "O mesmo",
        "O dobro",
        "O triplo"
      ],
      "correct": 1,
      "hint": "Compare as duas situações com os níveis do personagem e do inimigo iguais.",
      "explanation": "Com níveis iguais, o inimigo comum rende 150 EXP e o chefe rende 300 EXP."
    },
    "sourceRevision": "ae7061375af0d24a308fcf5ecbafa4b0eb1cde8924a794469511b284774b0f87"
  },
  {
    "id": "growth-analysis",
    "title": "O EXP que ainda está no chão também entra na conta",
    "source": "## Preveja o EXP do segundo inimigo {#try}\n\nImagine que você está no nível 1 com 900 EXP e derrota dois inimigos comuns de nível 1 em sequência. Se o primeiro orbe ainda estiver no chão quando o segundo inimigo cair, ele também rende 150 EXP? [Conferir a ordem das derrotas e o cálculo do EXP](lesson:growth-analysis)\n\nO primeiro rende 150 EXP. Ao somar esse valor para calcular a próxima recompensa, você chega a 1.000 EXP e passa a ter nível 2 na estimativa. O segundo inimigo fica um nível abaixo e rende 100 EXP. Ao receber os dois valores, você fica no nível 2 com 150 EXP.\n\n## Nível estimado e nível confirmado {#learn}\n\nPara calcular a recompensa de um inimigo, o jogo inclui o EXP pendente da aventura na estimativa de nível. O nível sobe de fato quando o EXP é confirmado, por exemplo, ao recolher os orbes. O que passa de 1.000 vai para o próximo nível.\n\nNo jogo principal, Jogo livre, Mugen Jigen, BlockDim normal e Desafio compartilham a evolução do personagem. Na prática, o nível ganho fica na própria sessão. Ao conferir o despertar no nível 1001 ou o [poder de combate](article:power-intro#learn) calculado com base no nível, repare em qual personagem você está vendo.",
    "search": [
      "EXP pendente",
      "experiência",
      "subir de nível",
      "evolução compartilhada",
      "despertar",
      "cálculo de EXP"
    ],
    "practice": {
      "cases": [
        "Primeiro inimigo",
        "Segundo inimigo",
        "Recolher o EXP dos dois"
      ],
      "fields": [
        "Nível confirmado",
        "Nível estimado",
        "EXP desta etapa",
        "EXP após recolher"
      ],
      "question": "Quanto EXP rende o segundo inimigo se você ainda não recolheu o primeiro orbe?",
      "choices": [
        "100 EXP",
        "150 EXP",
        "300 EXP"
      ],
      "correct": 0,
      "hint": "Use o nível estimado depois de somar o EXP deixado pelo primeiro inimigo.",
      "explanation": "Com os 150 EXP pendentes, a estimativa sobe para o nível 2. O segundo inimigo está um nível abaixo e rende 100 EXP."
    },
    "sourceRevision": "cd614c22700eaba83ac8f5620dec5178215fb6b8425e809d6ce641b45a3f6026"
  },
  {
    "id": "explore-intro",
    "title": "Uma pausa no mapa antes da próxima curva",
    "source": "## Encontre sua posição no mapa {#learn}\n\nDepois de duas curvas parecidas, é fácil esquecer por onde você veio. Procure o marcador do personagem no minimapa, no canto superior direito, e confira as paredes e os corredores em volta. Para ver uma área maior, pause o jogo e escolha Abrir mapa completo na aba Mapa.\n\nVocê pode ativar o Modo exploração antes de partir no Jogo livre ou no BlockDim para andar sem encontrar inimigos. Siga por uma bifurcação e veja que parte do terreno aparece no mapa.\n\n## Do mapa até as escadas {#try}\n\nNa segunda metade da [Prática de controles básicos](lesson:basic), você abre o mapa completo e, no objetivo seguinte, usa as escadas. Para consultar os comandos, veja [Pausa e mapa nos controles básicos](article:basic-controls#map). No andar seguinte, compare onde você abriu o mapa e quanto do terreno já aparece com o que viu no andar anterior.",
    "search": [
      "minimapa",
      "mapa completo",
      "posição atual",
      "escadas",
      "modo exploração",
      "controles básicos"
    ],
    "sourceRevision": "1110f7c796738d66912ef47535665fd3691813c7f53cfc48733949e005432568"
  },
  {
    "id": "explore-use",
    "title": "A escada parece perto. Por onde dá para chegar?",
    "source": "## Compare a distância aparente com o caminho {#try}\n\nMesmo com a escada logo atrás de uma parede, às vezes você precisa dar a volta para chegar até ela. Em [Contar os passos de um desvio](lesson:explore-use), selecione a passagem direta e a que tem uma parede no meio. Compare o menor número de passos. Antes de ver o resultado, imagine quantos passos você precisa para sair da linha e voltar a ela.\n\nVocê pode ampliar o mapa completo e usar Detalhes para conferir o ponto selecionado. Se não souber em que direção seguir, amplie a área ao seu redor e confira onde o corredor abre e onde fica o marcador da escada.\n\n## Use as rotas do minimapa {#learn}\n\nNas Configurações, use Inimigos e rotas no minimapa e Rota até a escada no minimapa para escolher quais caminhos exibir. A rota da escada aparece quando ela está liberada. Se ainda não apareceu, confira os inimigos e o objetivo do andar.\n\nNum andar de combate comum, você libera a escada ao derrotar os inimigos. Num andar com objetivo próprio, cumpra o objetivo indicado. Mudar a exibição da rota mantém as condições de avanço. [Usar as escadas](article:exploration#stairs)",
    "search": [
      "escada",
      "caminho mais curto",
      "linha de rota",
      "zoom",
      "detalhes",
      "parede",
      "mapa"
    ],
    "practice": {
      "cases": [
        "Corredor em linha reta",
        "Corredor com desvio"
      ],
      "fields": [
        "Menor número de passos até o destino"
      ],
      "question": "Qual é o menor número de passos até o destino no mapa com desvio?",
      "choices": [
        "4 passos",
        "5 passos",
        "6 passos"
      ],
      "correct": 2,
      "hint": "Conte os passos para sair da linha reta e voltar a ela depois da parede.",
      "explanation": "Com a parede na frente, passe uma casa por cima ou por baixo. São 2 passos a mais do que os 4 em linha reta, totalizando 6."
    },
    "sourceRevision": "e22af9f340662c36eef670398184f70afeff839017f8a5d95a01ed4fe979a068"
  },
  {
    "id": "explore-analysis",
    "title": "Quais casas entram na porcentagem de exploração?",
    "source": "## Calcule a proporção descoberta {#learn}\n\nSe você descobriu 12 das 20 casas de piso que entram na conta, explorou 60%. O jogo divide o número de casas de piso descobertas pelo total considerado e arredonda a porcentagem para um inteiro. Só o piso descoberto entra no numerador.\n\nQuando o andar define um conjunto de casas alcançáveis, o denominador é o piso desse conjunto dentro da área do objetivo. Sem essa definição, o jogo conta todo o piso do tabuleiro. Mesmo em terrenos com paisagens que se estendem ao longe, a extensão da paisagem por si só não define a porcentagem.\n\n## Compare descoberta com alcance {#try}\n\n[Investigar o terreno e o caminho](lesson:explore-analysis). Compare uma passagem bloqueada com a mesma passagem aberta. Veja quantas casas você alcança a pé a partir da entrada e quantos passos precisa dar até o destino. As casas alcançáveis do exercício e o piso já descoberto na aventura são medidas distintas.\n\nA porcentagem de exploração mostra quanto do mapa você já viu. O avanço depende do objetivo do andar e de a escada estar liberada. Confira as regras do andar para saber se precisa chegar a 100%. [Como contar os passos](article:maze-analysis#learn)",
    "search": [
      "porcentagem de exploração",
      "descoberta",
      "área alcançável",
      "área do objetivo",
      "denominador",
      "mapa completo",
      "arredondamento"
    ],
    "practice": {
      "cases": [
        "Parede central fechada",
        "Passagem central aberta"
      ],
      "fields": [
        "Casas de piso alcançáveis",
        "Menor número de passos"
      ],
      "question": "Ao abrir a passagem, dá para chegar a 9 casas partindo da entrada?",
      "choices": [
        "Sim",
        "Só a 4 casas",
        "Só a 8 casas"
      ],
      "correct": 0,
      "hint": "A abertura dá acesso ao piso à direita e à casa que era parede.",
      "explanation": "Com a passagem fechada, você alcança as 4 casas à esquerda. Ao abrir, entram na conta as 4 casas à direita e a casa do meio."
    },
    "sourceRevision": "0a3d96afb2ae9472219ddb80f8a1c5215816ce2f6775ac1c881c6c67a98ab6aa"
  },
  {
    "id": "challenge-play-intro",
    "title": "Entre na Floresta dos iniciantes",
    "source": "## Leia os detalhes da masmorra antes de entrar {#learn}\n\nNa tela de título, abra Jogar, escolha Desafio e selecione Floresta dos iniciantes no Mundo da natureza (mundo A). Depois de escolher a masmorra, confira nos detalhes o nível recomendado e o número de andares. Use o nível recomendado como referência para a força dos inimigos.\n\nVocê entra com o personagem que evoluiu no jogo principal. Se quiser andar um pouco para conhecer o modo, uma masmorra de nível recomendado baixo é um bom começo. Em qualquer masmorra, você pode consultar os detalhes antes de entrar.\n\n## Compare o primeiro e o último andar {#try}\n\n[Comparar os andares da Floresta dos iniciantes](lesson:challenge-play-intro). Antes de entrar, confira as condições de um andar perto da entrada e as do último. A floresta tem 10 andares. No último, há um chefe. A comparação abre sem iniciar uma partida. [Escolher uma masmorra do Desafio](article:challenge#select)",
    "search": [
      "Desafio",
      "Mundo da natureza",
      "mundo A",
      "Floresta dos iniciantes",
      "nível recomendado",
      "jogar"
    ],
    "practice": {
      "cases": [
        "Floresta dos iniciantes, 1º andar",
        "Floresta dos iniciantes, 10º andar"
      ],
      "fields": [
        "Andar atual",
        "Total de andares",
        "Chefe",
        "Nível do inimigo"
      ],
      "question": "Em que andar fica o chefe da Floresta dos iniciantes?",
      "choices": [
        "1º andar",
        "10º andar",
        "25º andar"
      ],
      "correct": 1,
      "hint": "Confira o total de andares e veja em qual deles há um chefe.",
      "explanation": "A floresta tem 10 andares. O chefe do 10º andar está no nível 15."
    },
    "sourceRevision": "77b6fd46bd1b8e2f29da2886aa19df69b03f4aa7af45426afe22d3ce9434fb70"
  },
  {
    "id": "challenge-play-use",
    "title": "Andares de masmorras comuns e mistas",
    "source": "## Use o número do andar do Desafio para se orientar {#learn}\n\nUma masmorra comum gera o terreno de acordo com o próprio tipo. A mista sorteia entre geradores e mundos ativos a cada andar. Se sair um mundo de vários andares, um deles vira o terreno do Desafio. O número do andar de origem pode ser diferente do número do seu andar no Desafio.\n\nPara continuar, escolha Retomar desafio na seleção de mundos e confira o nome da masmorra e o andar no Desafio. O personagem é compartilhado com outros modos, e o Desafio tem seu próprio espaço para registros e progresso da masmorra.\n\n## Qual é o número de cada andar? {#try}\n\n[Comparar as condições dos andares do Desafio](lesson:challenge-play-use). Compare uma masmorra comum e uma mista do mundo A. Veja como o tipo muda a escolha do terreno. A comparação mostra o andar do Desafio. Se uma masmorra mista do jogo mostrar também o andar do mundo de origem, descubra qual número serve para retomar a partida.\n\nAs cores refletem os atributos do mundo do Desafio que você escolheu. Para saber como são os corredores e os inimigos, confira também os detalhes da masmorra e o terreno. [Masmorras comuns e mistas](article:challenge#layouts)",
    "search": [
      "Desafio",
      "masmorra comum",
      "masmorra mista",
      "andar de origem",
      "andar do desafio",
      "retomar",
      "partida salva"
    ],
    "practice": {
      "cases": [
        "Floresta dos iniciantes, 1º andar",
        "Torre do fim, 1º andar"
      ],
      "fields": [
        "Tipo de masmorra",
        "Andar atual",
        "Total de andares"
      ],
      "question": "Em qual masmorra o mundo de origem é escolhido por sorteio?",
      "choices": [
        "Floresta dos iniciantes",
        "Torre do fim",
        "Nas duas"
      ],
      "correct": 1,
      "hint": "Nos detalhes, veja qual delas é comum e qual é mista.",
      "explanation": "A Torre do fim é mista. Nos dois casos, para retomar do 1º andar, use o número do andar do Desafio."
    },
    "sourceRevision": "5713ee80d006ea55dbbc95f79bdc47f6495cdee11198fd2c1ed66195893ed7d9"
  },
  {
    "id": "challenge-play-analysis",
    "title": "Do chefe derrotado até a conclusão do Desafio",
    "source": "## Compare os últimos andares {#learn}\n\nOs mundos A a J têm 10 masmorras cada, e o mundo X tem uma. São 101 ao todo. As masmorras de A a J terminam no 10º andar. A do mundo X termina no 25º. Na Floresta dos iniciantes, no mundo A, o chefe final está no nível 15. No último andar do mundo X, o nível de base é 1025 e o chefe está no nível 1054.\n\nPara concluir o Desafio, é preciso derrotar todos os inimigos da formação, vencer o chefe do último andar e pisar na escada liberada com o personagem vivo. O registro só é confirmado depois de contabilizar o EXP pendente. Se você parou depois de derrotar o chefe, salve e, ao retomar, procure o caminho até a escada.\n\n## Quatro momentos depois de vencer o chefe {#try}\n\n[Conferir quando o Desafio conta como concluído](lesson:challenge-play-analysis). O chefe do último andar da Floresta dos iniciantes já caiu. Compare quatro situações. Você ainda está longe da escada, está sobre ela com 0 HP, chegou com vida e EXP pendente ou chegou com vida e o EXP já foi contabilizado. Em qual momento o contador sobe? Confira no registro da prática.\n\nNas masmorras mistas, o jogo confere os mods ativos para recuperar a visita sorteada. Se mudar a configuração exigir descartar o progresso em andamento, confira qual partida será afetada. Em partidas antigas, com evolução separada por personagem, você pode preservar os registros e começar uma nova aventura. [Retomar um desafio](article:challenge#resume)",
    "search": [
      "Desafio",
      "chefe",
      "condição de vitória",
      "escada",
      "derrotar todos",
      "mundo X",
      "compatibilidade de partidas salvas"
    ],
    "practice": {
      "cases": [
        "Longe da escada",
        "Na escada com 0 HP",
        "Na escada, EXP pendente",
        "Na escada, EXP contabilizado"
      ],
      "fields": [
        "Personagem com vida",
        "Chegou à escada liberada com vida",
        "EXP pendente",
        "Desafios concluídos"
      ],
      "question": "Depois de vencer o chefe, quando aumenta o contador da prática?",
      "choices": [
        "Quando o personagem está longe da escada",
        "Quando chega à escada com vida e EXP pendente",
        "Quando chega à escada com vida e o EXP foi contabilizado"
      ],
      "correct": 2,
      "hint": "Confira se o personagem está vivo, se alcançou a escada liberada e se ainda há EXP pendente.",
      "explanation": "O contador chega a 1 quando o personagem alcança a escada liberada com vida e o EXP restante já foi contabilizado. Vencer o chefe deixa o contador como estava até cumprir essas condições."
    },
    "sourceRevision": "f4d994e3da55c02ca8d389b76c3f7b2a5a09dc14ab02cd0be046095ff8b6097e"
  },
  {
    "id": "generation-intro",
    "title": "Que terreno você quer explorar?",
    "source": "## Escolha pelo formato do mapa {#try}\n\nSalas pequenas ligadas por corredores, uma caverna sinuosa ou os caminhos estreitos de um labirinto. Qual deles você quer percorrer hoje? Em [Ver exemplos de geração](lesson:generation-intro), compare os mapas pequenos. Procure trechos em linha reta e veja quantas vezes o caminho se divide.\n\n## Escolha seu primeiro destino {#learn}\n\nNa tela de título, abra Jogar e selecione Jogo livre para escolher o mundo, a masmorra e o gerador. O gerador é o método que monta o terreno. Se quiser observar o formato com calma, ative o Modo exploração antes de partir. Para encontrar inimigos, deixe-o desativado.\n\nSe tiver uma partida de Jogo livre em andamento, use Continuar e confira o destino e o andar. Se a confirmação de nova partida indicar que o ponto salvo será afetado, confira o que você quer preservar antes de escolher. [Começar no Jogo livre](article:free-play#depart)",
    "search": [
      "Jogo livre",
      "geração",
      "terreno",
      "salas",
      "caverna",
      "labirinto",
      "modo exploração"
    ],
    "practice": {
      "cases": [
        "Salas e corredores",
        "Caverna",
        "Labirinto"
      ],
      "fields": [
        "Método de geração",
        "Semente",
        "Mapa",
        "Casas de piso alcançáveis"
      ]
    },
    "sourceRevision": "9503c6a684f41bfb28a21e3e3132aa18b4e915c8007070e0ad57240b72f8596d"
  },
  {
    "id": "generation-use",
    "title": "Ajuste os pesos e anote a semente",
    "source": "## Escolha quais terrenos entram no sorteio {#learn}\n\nEm Geração avançada · Opções, pesos e favoritos, no Jogo livre, você define o que pode sair no sorteio e quanto peso cada opção recebe. Os pesos vão de 0 a 10. Peso 0 tira aquela opção do sorteio. Salve nos favoritos as combinações que você mais usa depois de conferir as condições.\n\nPara voltar ao mesmo terreno, use o mesmo tamanho, gerador, semente e conjunto de mods. A semente é o número usado para gerar o terreno. Se você trocar as opções ou os pesos do sorteio, a mesma semente pode acabar escolhendo outro método.\n\n## Mantenha a semente e mude os pesos {#try}\n\n[Comparar pesos com a mesma semente](lesson:generation-use). O sorteio usa a semente 27 e tem duas opções, salas interligadas e caverna. Comece com peso 3 nas duas e depois suba só a caverna para 7. A fatia das salas interligadas cai de 3÷6 para 3÷10. Que diferença isso faz no sorteio? Por fim, coloque as salas interligadas em 0 e confira se saem da disputa.\n\nPara comparar métodos do WorldGen, abra “Outros” → “Meus mundos” → “Criar a partir de um mundo gerado” → “Laboratório de pesquisa” na tela de título. Ao escolher um mundo de Fantasy Realms, confira se é um mundo fixo, pronto para explorar, ou um mundo que gera o terreno conforme as opções. [Gerar outro terreno durante a criação](article:workshop#regenerate)",
    "search": [
      "geração avançada",
      "opções",
      "peso",
      "favoritos",
      "geografia",
      "WorldGen",
      "Fantasy Realms",
      "geração",
      "Laboratório de pesquisa",
      "Research Lab"
    ],
    "practice": {
      "cases": [
        "Os dois pesos em 3",
        "Só a caverna sobe para 7",
        "Salas interligadas em 0"
      ],
      "fields": [
        "Peso das salas interligadas",
        "Peso da caverna",
        "Semente do sorteio",
        "Gerador sorteado"
      ],
      "question": "Mantenha o peso das salas interligadas em 3 e suba o da caverna de 3 para 7. Qual gerador sai com a semente 27?",
      "choices": [
        "Salas interligadas",
        "Caverna",
        "Nenhum dos dois"
      ],
      "correct": 1,
      "hint": "A semente fica igual, mas a fatia das salas interligadas cai de 3÷6 para 3÷10.",
      "explanation": "Neste sorteio, saem salas interligadas com os dois pesos em 3 e caverna com os pesos 3 e 7. Ao colocar as salas interligadas em 0, só a caverna continua no sorteio."
    },
    "sourceRevision": "6db25b994bc2b25c5c2dbb440c209a7766d5f1fe42e2d31da0f5c28d63ee4221"
  },
  {
    "id": "generation-analysis",
    "title": "O que precisa ficar igual para reproduzir o terreno?",
    "source": "## Inclua a versão e as opções nas condições {#learn}\n\nMesmo com a mesma semente, o terreno muda se mudar o método que interpreta aquele número. É o que ocorre entre as versões 1.1 e 1.2 dos reinos de Fantasy Realms. Ao abrir uma partida antiga, o jogo confere os pacotes usados no salvamento. Uma nova aventura usa a configuração atual.\n\nAlguns geradores antigos recebem efeitos como água e lava pela camada de compatibilidade do jogo. Para saber se você pode atravessar ou tomar dano, confira como o terreno funciona. Em alguns casos, o jogo acrescenta efeitos visuais mantendo o terreno, as colisões e as regras de combate da versão anterior.\n\n## Mude uma condição por vez {#try}\n\n[Investigar a reprodução e os métodos de geração](lesson:generation-analysis). Refaça o mapa pequeno com as mesmas condições e confira se as paredes e os caminhos coincidem. Em seguida, mude só o método. Para comparar composições de biomas e geografia no WorldGen, registre também o terreno selecionado, a receita de geração e a versão executada.\n\nO laboratório de pesquisa permite comparar algoritmos e inspecionar sequências de processamento e geografias. Conferir o resultado numa criação e começar uma aventura num mundo autenticado do MME são operações distintas. [Escolher um mundo e suas condições](article:generated-worlds#select)",
    "search": [
      "reprodutibilidade",
      "tipo de geração",
      "configuração de mods",
      "versão do gerador",
      "bioma",
      "Fantasy Realms",
      "geração antiga",
      "colisão"
    ],
    "practice": {
      "cases": [
        "Refazer o labirinto com as mesmas condições",
        "Gerar caverna com a mesma semente"
      ],
      "fields": [
        "Método de geração",
        "Semente",
        "Mapa",
        "Casas de piso alcançáveis"
      ],
      "question": "Se o labirinto e a caverna recebem a mesma semente, as paredes e os caminhos ficam nas mesmas posições?",
      "choices": [
        "Tudo coincide",
        "Trocar o método muda as posições",
        "Os dois mapas ficam sempre simétricos"
      ],
      "correct": 1,
      "hint": "Mantenha a semente e o tamanho e identifique o que mudou.",
      "explanation": "Neste exemplo, trocar o método muda as posições. Repetir as mesmas condições no mesmo método reproduz o mapa."
    },
    "sourceRevision": "45d375e1478ea821658349967679a588e5028694baf859155d1969fc8543b6da"
  },
  {
    "id": "world-visits-intro",
    "title": "Escolha um mundo ou viaje por vários",
    "source": "## Escolha por onde começar {#learn}\n\nSe quiser passear por um cenário específico, abra Jogar e selecione MME. Em Escolher mundo, procure por categoria ou por nome. Em Sorteio, o jogo escolhe um destino de acordo com o tema ou a geografia que você indicar.\n\nNo Mugen Jigen, você visita outros mundos conforme avança. Se o mundo sorteado tiver vários andares, a visita acontece em um dos andares disponíveis para jogar. A tela mostra a que andar você chegou no Mugen Jigen e qual andar do mundo de origem está visitando.\n\n## Leia os dois números {#try}\n\n[Comparar as indicações de andar](lesson:world-visits-intro). No exemplo, identifique qual número é do Mugen Jigen e qual é do mundo visitado. Se entrar no mundo diretamente pelo MME, confira quantos andares ele tem antes de partir. [Viajar pelo Mugen Jigen](article:mugen-jigen#visits)",
    "search": [
      "MME",
      "Mugen Jigen",
      "mundo",
      "sorteio",
      "escolher mundo",
      "andar externo",
      "andar de origem"
    ],
    "practice": {
      "cases": [
        "Escolher o mundo diretamente",
        "Visitar pelo Mugen Jigen"
      ],
      "fields": [
        "Andar externo",
        "Andar do mundo de origem"
      ],
      "question": "Em “Mugen Jigen 120F / Mundo original 2F/3F”, o que representa 120F?",
      "choices": [
        "O andar alcançado dentro da visita",
        "O andar alcançado no Mugen Jigen",
        "O total de andares do mundo"
      ],
      "correct": 1,
      "hint": "Veja se 120F aparece ao lado de Mugen Jigen ou de Mundo original.",
      "explanation": "120F é o andar alcançado no Mugen Jigen. A visita acontece no 2º de 3 andares do mundo de origem."
    },
    "sourceRevision": "257f14c4e26da7bd11345c214c2808dbbdb839d5230a70d7e06cba24c91cf556"
  },
  {
    "id": "world-visits-use",
    "title": "Escolha quais mundos podem sair no sorteio",
    "source": "## Você quer definir o tema ou a geografia? {#try}\n\n[Comparar opções de sorteio](lesson:world-visits-use). Com a mesma semente, veja o resultado de um sorteio com tema fixo e de outro com geografia fixa. Pelos dados do mundo sorteado, identifique qual condição cada opção fixa. A comparação mantém seu destino de partida.\n\nEm Sorteio, Theme Random busca dentro do tema escolhido e Geography Random busca na geografia selecionada. Mega Discovery escolhe o tema e a geografia. Mega Chaos tem um sorteio próprio.\n\n## Confira se dá para entrar agora {#learn}\n\nNos detalhes de Escolher mundo, você pode conferir a geografia, a carga e os mods necessários. Há uma opção para incluir mundos pesados e experimentais no sorteio. Se faltar um mod ou um terreno necessário, o jogo informa por que aquele mundo não pode ser aberto.\n\nUse Aplicar ao jogo livre para escolher esse destino no Jogo livre. Para retomar uma aventura do MME, entre em Partidas salvas. Se a partida não abrir, confira os mods necessários e verifique de qual partida se trata antes de descartá-la. [Partidas salvas do MME](article:generated-worlds#resume)",
    "search": [
      "MME",
      "tema",
      "geografia",
      "Theme Random",
      "Geography Random",
      "carga",
      "aplicar ao jogo livre"
    ],
    "practice": {
      "cases": [
        "Theme Random",
        "Geography Random"
      ],
      "fields": [
        "Método",
        "Tema",
        "Geografia",
        "Mundo"
      ],
      "question": "Em qual método você escolhe a geografia antes de sortear?",
      "choices": [
        "Theme Random",
        "Geography Random",
        "Nos dois"
      ],
      "correct": 1,
      "hint": "Confira qual condição já estava definida em cada método.",
      "explanation": "Em Theme Random você escolhe o tema. Em Geography Random você escolhe a geografia."
    },
    "sourceRevision": "1dbbb90a7972a0a4c72d319d018334da8521be178cbdc143deb2487aae33c6a7"
  },
  {
    "id": "world-visits-analysis",
    "title": "Como o Mugen Jigen sorteia e retoma visitas",
    "source": "## Entenda as etapas do sorteio do Mugen Jigen {#learn}\n\nA versão atual separa as opções disponíveis por família. Há geradores do jogo e de mods, geradores antigos, biomas, receitas, Fantasy Realms, WorldGen 4.5 e MME, por exemplo. O jogo sorteia uma das famílias disponíveis com a mesma chance para cada uma. Em seguida escolhe uma opção daquela família e um andar dela.\n\nSe a mesma opção de execução tiver dois nomes ou representações, conta como uma só. Já o sorteio independente do MME aplica os filtros de tema ou de geografia às opções do MME. O jogo confere o catálogo da distribuição e quais mundos podem ser abertos com a configuração ativa.\n\n## Preveja onde a aventura recomeça {#try}\n\n[Comparar o progresso externo e as condições da visita](lesson:world-visits-analysis). O exercício calcula o andar de partida para duas situações preparadas. No jogo, se mudar os mods durante a visita do 120º andar, você refaz esse andar com um novo destino. Se já concluiu o 120º, o próximo destino é gerado para o andar seguinte. Em ambos os casos, o jogo preserva o progresso alcançado e a evolução do personagem.\n\nSe houver uma partida antiga do Mugen Jigen, confira o formato e o número do andar na tela. Quando houver masmorras adicionadas no menu Outras masmorras especiais, consulte o espaço de salvamento de cada uma. Para saber quais mods são necessários na retomada do MME independente ou como colocar uma partida em quarentena, veja [Configuração de mods e dados salvos](article:mods#saves).",
    "search": [
      "Mugen Jigen",
      "família de sorteio",
      "andar de origem",
      "retomar",
      "configuração de mods",
      "conclusão",
      "quarentena",
      "masmorras especiais"
    ],
    "practice": {
      "cases": [
        "Visita em andamento no 120º andar",
        "120º andar concluído"
      ],
      "fields": [
        "Andar externo salvo",
        "Andar de partida após a mudança"
      ],
      "question": "Se mudar os mods depois de concluir o 120º andar, em qual andar começa a próxima visita?",
      "choices": [
        "119º andar",
        "120º andar",
        "121º andar"
      ],
      "correct": 2,
      "hint": "O jogo já registrou a conclusão da visita no 120º andar.",
      "explanation": "Ao concluir, a nova visita começa no 121º andar. Se mudar os mods durante a visita, você volta a explorar no 120º."
    },
    "sourceRevision": "dea967403cd3caf3b9f794500d92e544050509cc6ce82aad00b50d27d9a13730"
  },
  {
    "id": "block-combine-intro",
    "title": "Escolha as quatro peças da masmorra",
    "source": "## Experimente trocar um bloco {#try}\n\n[Combinar peças no BlockDim](lesson:block-dim). Escolha uma opção em cada um dos quatro campos. Depois, troque só o 1º bloco e abra Detalhes da combinação. A mesma dimensão pode dar origem a outra masmorra. O que mudou chamou sua atenção, o nível, a profundidade ou os terrenos possíveis?\n\n## O que os quatro campos definem? {#learn}\n\nA dimensão dá o nível de base da masmorra. Os blocos dos campos 1º, 2º e 3º têm valores que aumentam ou diminuem o nível e mudam a largura ou a profundidade. Os tipos de geração incluídos nos blocos também ajudam a definir como serão os andares.\n\nNESTED tem um ajuste separado. Mantenha a dimensão e os três blocos e mude NESTED para ver o que acontece com o nível. Quando quiser entrar na masmorra, siga os passos de [Jogar e salvar uma combinação](article:block-dim#launch).",
    "search": [
      "BlockDim",
      "dimensão",
      "1º bloco",
      "2º bloco",
      "3º bloco",
      "NESTED",
      "detalhes da combinação"
    ],
    "sourceRevision": "66e0db0ef3ecec5c6a2f6bd86bdeb3e9961f1b946d74c703e303074a8e77f191"
  },
  {
    "id": "block-combine-use",
    "title": "Dois sorteios para escolher antes de jogar",
    "source": "## Decida o que você quer escolher {#learn}\n\nEm Sorteio da combinação, use Sortear combinação com estas condições para estabelecer uma meta para a soma dos ajustes de nível dos três blocos. É uma opção quando você gosta da dimensão atual e quer mudar os terrenos possíveis. No sorteio uniforme, as opções de cada campo têm a mesma chance. Em ambos os casos, você pode ver os detalhes antes de jogar.\n\nPara entrar logo numa masmorra próxima do nível do personagem, selecione Sortear para o nível atual e jogar. O jogo usa o nível para fixar NESTED e a faixa de dimensão. Depois procura uma combinação próxima naquela faixa. Essa opção inicia a partida.\n\n## Mesma meta, outra combinação {#try}\n\n[Comparar ajustes de nível](lesson:block-combine-use). Mantenha a dimensão e NESTED e compare a soma dos ajustes, o nível da combinação e os tipos de geração. Duas combinações podem ter a mesma soma e produzir terrenos diferentes. É como trocar a decoração sem mexer no nível.\n\nEm Histórico e partidas salvas ficam as partidas anteriores e os favoritos. Você pode salvar nos favoritos antes de jogar e retomar as opções com Restaurar na seleção atual. Se faltar um mod, instale o pacote indicado ou selecione outro item. [Histórico e nova partida](article:block-dim#launch)",
    "search": [
      "condições do sorteio",
      "chances iguais",
      "ajuste de nível",
      "nível atual",
      "tipo preferido",
      "histórico e partidas salvas",
      "restaurar na seleção atual"
    ],
    "practice": {
      "cases": [
        "Esquecido (忘却の)",
        "Avenida enferrujada (錆色アベニュー)"
      ],
      "fields": [
        "Soma dos ajustes de nível",
        "Nível da combinação",
        "Tipo de geração",
        "Profundidade"
      ],
      "question": "Com a dimensão A e NESTED 1, o que muda ao trocar só o 1º bloco?",
      "choices": [
        "Só o nível da combinação",
        "Os terrenos possíveis e a profundidade",
        "Nada muda"
      ],
      "correct": 1,
      "hint": "Nos dois casos, o ajuste de nível do 1º bloco é 0.",
      "explanation": "Nos dois casos, o nível da combinação é 1. Os terrenos possíveis mudam e a profundidade cai de 3 para 2."
    },
    "sourceRevision": "5b74e4f11b45ebb3643225220fe9318f5acc352f36042549b9880f843472fe57"
  },
  {
    "id": "block-combine-analysis",
    "title": "Entre os níveis 2600 e 2601, qual faixa sai?",
    "source": "## Calcule separadamente a combinação e a busca {#learn}\n\nO nível exibido é o nível de base da dimensão, mais os três ajustes de nível, mais 2600 × (NESTED − 1), com mínimo de 1. A profundidade é 1 mais os três ajustes de profundidade, dentro do intervalo de 1 a 15. Se nenhum andar de chefe estiver indicado nesse intervalo, o chefe fica no último. Tipos de geração repetidos contam como um só.\n\nNo sorteio para o nível atual, com as dimensões padrão, o nível 2600 cai em NESTED 1 e dimensão Z. O nível 2601 cai em NESTED 2 e dimensão A. Dentro da faixa, o jogo busca a menor diferença absoluta entre o nível do personagem e o da combinação antes de aplicar o mínimo. Primeiro ordena as somas dos ajustes do 2º e do 3º bloco. A cada escolha de 1º bloco, procura as somas mais próximas logo abaixo e logo acima da meta restante. Uma delas é a mais próxima, o que dá a mesma diferença mínima que testar tudo na faixa. Se vários blocos têm o mesmo ajuste, o número de combinações também afeta o sorteio.\n\n## Faça sua previsão antes de cruzar o limite {#try}\n\n[Conferir o limite de nível](lesson:block-combine-analysis). Experimente os níveis 2600 e 2601 do personagem com o mesmo sorteio de “Sortear para o nível atual e jogar”. Para facilitar a comparação, o exercício usa o mesmo valor aleatório nos dois sorteios. Você escolhe o nível do personagem. Os dois primeiros resultados mostram o NESTED e a dimensão sorteados. Seu personagem e seus dados salvos ficam como estavam.\n\nOs outros quatro resultados vêm de uma combinação manual. Use o NESTED sorteado e mantenha a dimensão A padrão e os blocos Esquecido (忘却の), Piso oleoso (油膜の床) e Mar de árvores (樹海). Os três ajustes de nível são 0. Com NESTED 1, a combinação na dimensão A dá nível 1. E com NESTED 2? A profundidade continua 3 e o chefe continua no terceiro andar. A semente padrão também fica igual porque os quatro IDs da seleção são os mesmos.",
    "search": [
      "fórmula da combinação",
      "valor absoluto",
      "nível 2600",
      "nível 2601",
      "dimensão Z",
      "andar do chefe",
      "semente"
    ],
    "practice": {
      "cases": [
        "Personagem de nível 2600",
        "Personagem de nível 2601"
      ],
      "fields": [
        "NESTED sorteado",
        "Dimensão sorteada",
        "Nível da combinação na dimensão A",
        "Profundidade da combinação manual",
        "Andar do chefe na combinação manual",
        "Semente padrão da combinação manual"
      ],
      "question": "Com o personagem no nível 2601, que faixa sai no sorteio e que nível dá a combinação manual na dimensão A com esse NESTED?",
      "choices": [
        "NESTED 2, dimensão Z / combinação de nível 2601",
        "NESTED 2, dimensão A / combinação de nível 1",
        "NESTED 2, dimensão A / combinação de nível 2601"
      ],
      "correct": 2,
      "hint": "Confira qual dimensão saiu com o nível 2601. Na combinação manual, use o NESTED sorteado para calcular quanto somar ao nível de base 1 da dimensão A.",
      "explanation": "Com nível 2600, saem NESTED 1 e dimensão Z. Com nível 2601, saem NESTED 2 e dimensão A. Na combinação manual, a dimensão A fica fixa. Some 2600 ao nível de base 1 para chegar a 2601."
    },
    "sourceRevision": "195f5ccda93dad4892be58ea3eeb34c2ba8985dcd07635c33bf6541fa048b20f"
  },
  {
    "id": "create-world-intro",
    "title": "Abra o Popit e mude uma bandeira de lugar",
    "source": "## Comece abrindo as ferramentas {#learn}\n\nDepois de entrar no Modo Deus em Meus mundos, abra o Popit. Para pisos e paredes, escolha Ferramentas. Inimigos e objetos ficam na Bolsa de itens. Para enfeitar, use Decorações. Há várias opções, mas uma bandeira basta para começar.\n\nDepois de colocar a bandeira, você pode pegá-la de novo com o Cursor Popit, que tem dois anéis na ponta. Se ela sair do lugar, reposicione ou use Desfazer. Experimente também Refazer para recuperar a edição desfeita. Os comandos de cada dispositivo estão em [Editar com o Popit](article:workshop#edit).\n\n## Coloque um objeto e mova mais uma casa {#try}\n\n[Praticar a criação de um mundo](lesson:workshop). Depois de criar pisos e paredes, experimente o objetivo de pegar com o Cursor Popit um inimigo que você colocou. Compare a prévia no cursor com o objeto que ficou no mundo depois de confirmar. Ao trocar de ferramenta, confira também qual objeto aparece para a próxima colocação.",
    "search": [
      "Meus mundos",
      "Popit",
      "ferramentas",
      "bolsa de itens",
      "cursor",
      "pegar",
      "desfazer"
    ],
    "sourceRevision": "80b2c8953c647a34fb85d1555b3961a904904a0eccaec6990315512690ba7618"
  },
  {
    "id": "create-world-use",
    "title": "Faça o caminho que aparece bater com o que dá para andar",
    "source": "## Desenhe um caminho sobre a imagem {#learn}\n\nUma pintura no piso ou uma luz a mais pode ajudar a achar a entrada da mesma sala. Se mudar só o fundo ou só a iluminação antes de testar, fica mais fácil descobrir o que ajudou. Além da cor, marque o caminho com bandeiras ou padrões no piso.\n\nNum projeto com imagem fixa, você ajusta a aparência e as áreas de passagem separadamente. Uma porta desenhada continua fechada se você bloquear o local com a ferramenta de passagem. Você também pode liberar um lugar que parece uma parede. Ande do ponto de partida até a escada, incluindo as curvas, para descobrir becos sem saída inesperados.\n\n## Mude a passagem sem alterar o desenho {#try}\n\n[Comparar as configurações de passagem](lesson:create-world-use). Selecione “Bloquear a passagem” e “Abrir a passagem”. Compare os resultados para descobrir se abrir um quadrado libera o caminho até a escada. O desenho da porta é o mesmo. Para colocar marcadores ou percorrer o caminho no seu projeto, veja como usar imagens fixas em [Guardar seu trabalho](article:workshop#projects).\n\nUm contorno verde indica que só aquele objeto está com o tempo parado enquanto você edita. Use o controle de tempo do mundo quando precisar parar tudo em volta.",
    "search": [
      "imagem fixa",
      "ferramenta de passagem",
      "fundo",
      "iluminação",
      "cor",
      "pintura",
      "pausa local"
    ],
    "practice": {
      "cases": [
        "Bloquear a passagem",
        "Abrir a passagem"
      ],
      "fields": [
        "Configuração de passagem",
        "Acesso à escada"
      ],
      "question": "Se a porta da imagem estiver bloqueada, o que você precisa mudar para passar por ela?",
      "choices": [
        "Cor do fundo",
        "Configuração de passagem",
        "Intensidade da luz"
      ],
      "correct": 1,
      "hint": "Confira a porta desenhada e as áreas por onde se pode andar separadamente.",
      "explanation": "A configuração de passagem define o caminho em uma imagem fixa. O fundo e a iluminação podem indicar por onde ir."
    },
    "sourceRevision": "fd355cb9c8eb4180f4ece6444a768e2fd0ddaecb8e9e43cb14f41315e9c5f897"
  },
  {
    "id": "create-world-analysis",
    "title": "Teste o mesmo trecho outra vez nas mesmas condições",
    "source": "## Prepare o teste {#learn}\n\nPara ver na hora as mudanças que você fez, use Teste em tempo real. As mudanças durante o teste ficam no mundo ao voltar para o Modo Deus. Partida completa, no menu de pausa, cria um estado de teste a partir do projeto inicial. Use Voltar à edição para restaurar o estado que tinha antes. Assim dá para investigar a mesma situação sem desfazer a posição dos inimigos.\n\nNo projeto, você define o nível inicial do personagem, o dos inimigos e as condições de vitória. Para a condição Escada, confira se há um caminho do ponto de partida até ela. Para Chefe, confira o inimigo que serve de objetivo. Ao mudar o nível inicial na Partida completa, a dificuldade da mesma disposição pode mudar sem alterar o terreno. Mantenha a condição de vitória e o ponto de partida para identificar o efeito da mudança.\n\n## Ande, lute e volte à edição {#try}\n\n[Conferir o que a partida completa restaura](lesson:create-world-analysis). Você começa no editor com um projeto de prática que tem um inimigo. Pause, abra “Visão geral” e selecione “Partida completa”. Afaste-se pelo menos um quadrado do ponto de partida e derrote o inimigo, na ordem que preferir. Depois pause e selecione “Voltar à edição” em “Visão geral”. Compare a posição do personagem e o número de inimigos vivos antes, durante e depois da partida completa.\n\nVoltar à edição restaura o estado preservado no início da partida completa. O exercício usa um projeto próprio. Você pode deixá-lo aberto sem salvar. Consulte [Testar agora ou jogar desde o início](article:workshop#playtest) para comparar com o teste em tempo real.\n\nPara continuar editando, use o arquivo de projeto. Para oferecer a criação como destino da partida principal, exporte o mod para a aventura. A verificação da exportação indica se os materiais e as regras podem ser incluídos no mod.",
    "search": [
      "jogo completo",
      "teste em tempo real",
      "voltar à edição",
      "ponto de partida",
      "condição de vitória",
      "nível do inimigo",
      "exportar projeto"
    ],
    "practice": {
      "cases": [
        "Edição antes da partida completa",
        "Durante a partida completa",
        "Edição após voltar"
      ],
      "fields": [
        "Posição do personagem (quadrados)",
        "Inimigos vivos"
      ],
      "question": "O que acontece com a posição do personagem e o número de inimigos vivos ao selecionar “Voltar à edição”?",
      "choices": [
        "O personagem fica no lugar a que chegou e o inimigo continua derrotado",
        "O personagem volta ao quadrado inicial e há um inimigo vivo de novo",
        "Só o personagem volta à posição inicial"
      ],
      "correct": 1,
      "hint": "Compare os resultados da edição antes da partida completa e depois de voltar.",
      "explanation": "A partida completa acontece em um estado separado. Ao voltar à edição, você recupera o estado guardado no início, com a posição do personagem e o inimigo. O exercício não reabre um projeto salvo."
    },
    "sourceRevision": "38bafe8aab3a967e1e85966d1d9001065fd1d6a9d000d843bf8e8ad5d2256f0f"
  },
  {
    "id": "mod-workflow-intro",
    "title": "Confira o pacote e a versão antes de instalar",
    "source": "## O que olhar ao instalar {#learn}\n\nMods são pacotes que acrescentam terrenos, aparência e sons ao jogo. Um projeto também pode precisar de um mod específico. Antes de importar, confira de onde veio o arquivo, o nome do pacote e a versão.\n\nNa tela de título, abra Gerenciar mods, escolha Verificar e importar e selecione o .yuactionmod. Um pacote ativo passa a aparecer entre as opções que o jogo usa. Se ele precisar de outro pacote, providencie a versão exigida e confira as instruções de instalação. Uma masmorra criada e o material do piso, por exemplo, podem vir em pacotes separados.\n\n## Confira o estado do arquivo de prática {#try}\n\n[Instalar o mod de prática](lesson:mod-workflow-intro). Depois de importar, confira o nome, a versão e se o pacote está ativo. A atividade usa um arquivo próprio, sem precisar selecionar suas partidas ou seus mods. Se a instalação normal parar, consulte [Instalação e dependências](article:mods#dependencies).",
    "search": [
      "gerenciar mods",
      "pacote",
      "versão",
      "instalar",
      "verificar e importar",
      ".yuactionmod",
      "ativar"
    ],
    "practice": {
      "cases": [
        "Antes de instalar",
        "Instalar o mod de prática"
      ],
      "fields": [
        "ID do pacote",
        "Versão",
        "Pacotes ativos"
      ],
      "question": "Depois de importar, onde você confirma que o mod de prática está disponível?",
      "choices": [
        "Só no nome do arquivo",
        "Na lista de pacotes ativos",
        "No nível do personagem"
      ],
      "correct": 1,
      "hint": "Depois de escolher o arquivo, confira o resultado da verificação e da ativação.",
      "explanation": "Depois da verificação, confira o ID e a versão na lista de pacotes ativos."
    },
    "sourceRevision": "a1ffe78c4a1d45980c8c65c45b3914382d6795665e7a55c848917c7b4784e60f"
  },
  {
    "id": "mod-workflow-use",
    "title": "Desativar, atualizar ou remover?",
    "source": "## Escolha conforme o que você quer fazer {#learn}\n\nPara jogar um tempo sem um pacote, use Desativar. O pacote fica guardado e pode ser ativado de novo. Para atualizar os mods ativos da distribuição, use Atualizar mods ativos para a versão mais recente. Remover apaga o arquivo que você instalou manualmente. Se outro pacote depende dele, pode ser que o jogo não permita removê-lo.\n\nPara adiar a troca, agende em Mods na próxima inicialização. Você pode cancelar o agendamento se mudar de ideia. Mesmo agendada, a ação fica marcada como incompleta se exigir descartar uma partida salva. Se quiser aplicar a mudança na hora, verifique na confirmação quais partidas deixam de ficar disponíveis.\n\n## Veja o resultado de cancelar o agendamento {#try}\n\n[Comparar mudanças com um mod de prática](lesson:mod-workflow-use). Compare agendar, cancelar e desativar para ver quando a lista de pacotes ativos muda. Voltar ao jogo base desativa os mods adicionais. Confira separadamente quais arquivos ficaram guardados e quais partidas podem ser retomadas. [Mudanças que afetam partidas salvas](article:mods#saves)",
    "search": [
      "atualizar",
      "desativar",
      "remover",
      "agendamento",
      "cancelar agendamento",
      "jogo base",
      "retomar partida"
    ],
    "practice": {
      "cases": [
        "Agendar uma troca",
        "Cancelar o agendamento",
        "Desativar um pacote ativo"
      ],
      "fields": [
        "Ação agendada",
        "Pacotes ativos",
        "Pacotes guardados"
      ],
      "question": "O que você escolhe para deixar de usar um mod agora e reutilizar a mesma versão depois?",
      "choices": [
        "Remover",
        "Desativar",
        "Cancelar o agendamento"
      ],
      "correct": 1,
      "hint": "Você quer parar de usar o pacote por enquanto.",
      "explanation": "Desativar tira o pacote das opções, mas mantém o arquivo guardado. O agendamento se refere à próxima abertura do jogo."
    },
    "sourceRevision": "eff5b4c15f6d7ec910097adf82441e6673e1f4fc7115dfe66c07a3f0a90dee16"
  },
  {
    "id": "mod-workflow-analysis",
    "title": "Siga as referências entre pacotes e versões",
    "source": "## Leia as setas entre os pacotes {#learn}\n\nSe o projeto A usa um material do pacote de terreno B, podemos desenhar uma seta de A para B. Essas relações formam um grafo de dependências. No MOD 3.0, além do ID do pacote e do intervalo de versões aceito, a referência precisa cumprir o export de quem publica o material e o allow de quem o usa. Para um mesmo ID, só uma versão pode estar ativa de cada vez.\n\nSe faltar uma versão, confira o intervalo que A exige e os materiais que B de fato exporta. Se seguir as setas trouxer você de volta ao ponto inicial, o ciclo pode impedir o carregamento na ordem necessária. Quando uma dependência opcional tem uma alternativa, essa alternativa precisa cumprir as mesmas condições de uso.\n\n## Compare dois estados parecidos {#try}\n\n[Comparar a versão ativa do pacote de prática](lesson:mod-workflow-analysis). Anote o ID, a versão e a combinação ativa para comparar antes e depois da atualização. No jogo, ao retirar uma versão usada por uma partida salva, confira na confirmação o que será afetado. A troca de um mod referenciado por uma partida independente do MME é recusada.\n\nO nome e a versão podem ser iguais mesmo quando o arquivo mudou. Uma partida normal identifica a configuração por dados como ID, versão e um valor que verifica o conteúdo. Ao usar pacotes antigos ou exportar um projeto, faça a verificação no ambiente de jogo e confira as versões e os materiais exigidos. [Conferir a instalação](article:mods#dependencies)",
    "search": [
      "grafo de dependências",
      "ID do pacote",
      "export",
      "allow",
      "compatibilidade",
      "ciclo",
      "valor de verificação"
    ],
    "practice": {
      "cases": [
        "Instalar a primeira versão",
        "Instalar a versão nova"
      ],
      "fields": [
        "ID do pacote",
        "Versão",
        "Pacotes ativos"
      ],
      "question": "Se uma nova versão do mesmo ID fica ativa, em que estado fica a anterior?",
      "choices": [
        "As duas ficam ativas",
        "A antiga fica desativada",
        "O ID da versão antiga muda sozinho"
      ],
      "correct": 1,
      "hint": "Cada ID de pacote pode ter apenas uma versão ativa.",
      "explanation": "Quando a versão nova do mesmo ID entra na lista de ativos, a anterior sai. Você pode conferir os arquivos guardados separadamente."
    },
    "sourceRevision": "d722daecc1d88ce8545eb276da2a88618ab1792fdce8f0911c367adf8917cc4f"
  },
  {
    "id": "play-setup-intro",
    "title": "Controles que combinam com você e letras fáceis de ler",
    "source": "## Confira o conforto nos primeiros passos {#learn}\n\nNo teclado e mouse, experimente as teclas de movimento e o cursor. Na tela sensível ao toque, use o analógico no canto inferior esquerdo. No controle, use o analógico esquerdo. Depois, troque de arma, abra a pausa e volte. Veja quais botões correspondem ao seu dispositivo em [Controles básicos](article:basic-controls#move).\n\nSe as letras forem pequenas, ajuste Tamanho do texto. Para mudar os botões de jogo e os guias de comando, ajuste Tamanho da interface. Comece com volume baixo e depois ajuste ao seu gosto. Para retomar uma aventura, abra Jogar na tela de título e use Continuar ou a opção de retomada do modo.\n\n## Procure a mesma ação em outro dispositivo {#try}\n\n[Experimentar os controles básicos](lesson:basic). Primeiro ande, troque de arma e pause do jeito que já conhece. Se tiver outro dispositivo à mão, tente as mesmas ações com ele. Se tiver só um, basta saber como se mover e voltar do menu de pausa.",
    "search": [
      "teclado",
      "mouse",
      "toque",
      "controle",
      "tamanho do texto",
      "tamanho da interface",
      "continuar"
    ],
    "sourceRevision": "4cc56e94c80bd58231723aeb0542b9b6023f83f588b6ca4de235994e9a6a2797"
  },
  {
    "id": "play-setup-use",
    "title": "Deixar o jogo atacar ou também andar até o inimigo",
    "source": "## Escolha o que quer comandar {#learn}\n\nQuer escolher seu caminho e deixar o jogo atacar quando estiver perto o suficiente? Experimente o Ataque automático. Ele mira nos inimigos que estão no alcance da arma atual e com caminho livre de paredes. A Batalha automática também procura inimigos e move o personagem até eles. Se você indicar uma direção, o movimento automático pausa enquanto você muda o trajeto.\n\nO Modo do cursor muda a ação ao indicar um ponto com mouse ou toque. Se estiver difícil mirar no controle, ajuste a assistência de mira do analógico direito. Escolha com base no dispositivo que usa e veja o que muda na prática.\n\n## Escolha um auxílio para cada situação {#try}\n\n[Comparar os auxílios de controle](lesson:play-setup-use). Compare o caso em que você quer escolher por onde ir num corredor estreito com aquele em que pode deixar o jogo escolher o caminho. Se a música estiver difícil de ouvir ou um marcador estiver difícil de ver, mude uma opção por vez em [Configurações](article:settings#options).",
    "search": [
      "ataque automático",
      "batalha automática",
      "modo do cursor",
      "assistência de mira",
      "analógico direito",
      "movimento manual"
    ],
    "practice": {
      "cases": [
        "Andar por conta própria e deixar o jogo atacar",
        "Ir automaticamente até o próximo inimigo"
      ],
      "fields": [
        "Auxílio de ataque",
        "Auxílio de movimento"
      ],
      "question": "Se quiser escolher o destino e automatizar os ataques contra inimigos ao alcance, qual opção ajuda?",
      "choices": [
        "Ataque automático",
        "Batalha automática",
        "Tamanho da interface"
      ],
      "correct": 0,
      "hint": "Pense se você quer deixar o jogo procurar o inimigo e andar até ele.",
      "explanation": "O Ataque automático mira nos inimigos ao alcance e com linha de tiro livre. A Batalha automática também ajuda a se mover."
    },
    "sourceRevision": "d9bf782a8a72f9b023631803dba4cb5a92f405078639959f4ac75da5942ff2c7"
  },
  {
    "id": "play-setup-analysis",
    "title": "Três coisas para conferir quando a partida salva não abre",
    "source": "## Separe aventura, projeto e preparação do dispositivo {#learn}\n\nImportar uma aventura substitui o personagem, as informações de retomada dos modos e as configurações no destino. Exporte primeiro as aventuras que quer preservar. Transfira projetos em arquivos .yuworld.json e adicione novamente os arquivos originais à biblioteca de música no destino. Providencie também as versões compatíveis dos mods exigidos. [Transferir dados salvos](article:settings#saves)\n\nCada modo tem seu local de salvamento. Descartar outra partida não recupera a versão de que o MME independente precisa. Os modos também tratam partidas antigas de maneiras diferentes. Antes de colocar uma partida em quarentena, confira a opção para recuperar os dados de origem.\n\n## Escolha como recuperar seus dados {#try}\n\n[Experimentar a importação com dados de prática](lesson:play-setup-analysis). Compare o cancelamento na confirmação com a importação confirmada. Se a aventura voltar mas a lista de projetos ficar vazia, confira [como abrir o arquivo de projeto](article:workshop#projects).\n\nPara jogar offline no navegador, abra o jogo com internet primeiro e confira se as telas e os mundos que quer usar estão disponíveis. Se a atualização ficar sem espaço ou perder a conexão, talvez o jogo continue na versão anterior. Alguns mundos ou arquivos de som ainda podem precisar ser obtidos. Se tiver problemas, veja se o jogo abre com internet e consulte [Solução de problemas](article:troubleshooting#problems).",
    "search": [
      "JSON da partida",
      "cópia de segurança",
      "substituir",
      "partida em quarentena",
      "offline",
      "PWA",
      "espaço livre"
    ],
    "practice": {
      "cases": [
        "Cancelar na confirmação",
        "Confirmar a importação"
      ],
      "fields": [
        "Nível do personagem",
        "Dados de retomada",
        "Projetos guardados"
      ],
      "question": "Ao confirmar a transferência do JSON da aventura, como você recupera os projetos de Meus mundos?",
      "choices": [
        "A aventura já inclui os projetos",
        "Abra o arquivo de projeto separadamente",
        "Confirme duas vezes para incluir os projetos"
      ],
      "correct": 1,
      "hint": "A aventura e os projetos editáveis ficam salvos em lugares diferentes.",
      "explanation": "O JSON recupera personagem, aventura e configurações. Para projetos, use .yuworld.json."
    },
    "sourceRevision": "0c309356d92875114fba9a34c837fc56e52cce13428d50a6084d5281ad1b3385"
  },
  {
    "id": "math-log-intro",
    "title": "O expoente conta quantas vezes multiplicamos por 10",
    "source": "10, 100, 1.000. Comece com 1 e multiplique por 10. A cada multiplicação aparece mais um zero à direita. Um número pequeno no alto diz quantas multiplicações foram feitas e poupa o trabalho de contar a fileira inteira.\n\n## Quantas vezes você multiplicou por 10? {#learn}\n100 é o resultado de multiplicar 1 por 10 duas vezes. Podemos escrever 10². O 2 no alto se chama expoente. Sem multiplicar nenhuma vez, você ainda tem 1. É por isso que 10⁰ vale 1.\n\nNa notação com setas deste jogo, 10² pode aparecer como “10↑2”. Como o poder de combate no nível 1 é 100 J, a mesma exibição fica “10↑2 J”. J acompanha o valor exibido de poder de combate. O dano de um ataque tem outro cálculo.\n\n## Volte da seta ao número 100 {#try}\nEm [Ler o número à direita da seta](lesson:math-log-intro), compare a notação do nível 1 com o número comum. Comece com 1, conte nos dedos quantas vezes multiplica por 10 e escolha o resultado.\n\nSubir de nível pode dar a impressão de que o poder de combate exibido sempre sobe. Neste jogo, os níveis 5 e 6 mostram 200 J. Na tela, confira o nível e o expoente separadamente.",
    "search": [
      "poder de combate",
      "expoente",
      "potência",
      "potência de 10",
      "notação com setas",
      "100 J"
    ],
    "practice": {
      "cases": [
        "Nível 1",
        "Nível 5",
        "Nível 6"
      ],
      "fields": [
        "Notação científica (J)",
        "Notação com setas (J)",
        "Logaritmo na base 10"
      ],
      "question": "A notação “10↑2 J” do nível 1 corresponde a que valor em J na exibição?",
      "choices": [
        "20 J",
        "100 J",
        "1.000 J"
      ],
      "correct": 1,
      "hint": "Comece com 1. A cada multiplicação por 10, acrescente um zero.",
      "explanation": "1×10×10=100. O 2 à direita indica duas multiplicações por 10."
    },
    "sourceRevision": "e8252bb2d41d890a96b87cae5154a3c4e0f373f9fc22361dd0e5912724a238a1"
  },
  {
    "id": "math-log-use",
    "title": "Subtraia os logaritmos para descobrir a razão",
    "source": "Quando você divide duas potências de 10, pode cancelar os fatores em comum. Para dividir dez mil por mil, dá para deixar os zeros no papel.\n\n## Compare dez mil com mil {#learn}\nA que potência você eleva 10 para chegar a um número positivo? Esse expoente é o logaritmo na base 10. O logaritmo de mil é 3 e o de dez mil é 4. Como 10⁴ ÷ 10³ = 10¹, dez mil é 10 vezes mil.\n\nAo dividir A por B, com os dois positivos, subtraia o logaritmo de B do de A para encontrar o logaritmo da razão. Diferença 0 indica valores iguais. Diferença 1 indica uma razão de 10. Com diferença de 0,1, a razão é 10 elevado a 0,1, ou cerca de 1,26.\n\n## Do nível 11 ao 21 {#try}\nEm [Encontrar a razão entre os poderes de combate](lesson:math-log-use), compare os níveis 11 e 21. O jogo exibe 1,000 J e 10,000 J. Use a diferença dos logaritmos para escolher quantas vezes o valor aumentou.\n\nEm porcentagem, 10 vezes é 1.000% do valor original. Para informar o aumento, tire os 100% de partida. O resultado é um aumento de 900%. O logaritmo na base 10 também aparece ao [ler uma razão de amplitudes em dB](article:eq-analysis#learn).",
    "search": [
      "logaritmo",
      "logaritmo na base 10",
      "regras de expoentes",
      "fator",
      "aumento percentual",
      "dB",
      "proporção"
    ],
    "practice": {
      "cases": [
        "Nível 11",
        "Nível 21"
      ],
      "fields": [
        "Notação científica (J)",
        "Notação com setas (J)",
        "Logaritmo na base 10"
      ],
      "question": "Quantas vezes o poder de combate do nível 21 vale o do nível 11?",
      "choices": [
        "1 vez",
        "10 vezes",
        "100 vezes"
      ],
      "correct": 1,
      "hint": "Subtraia os dois logaritmos na base 10 para obter o expoente da razão.",
      "explanation": "4−3=1. Como 10¹ vale 10, a razão é de 10 vezes."
    },
    "sourceRevision": "9645d9037bcc214d68af40a975962edde5c3dd9fd61fbdc39b41cb6927a6cb09"
  },
  {
    "id": "math-log-analysis",
    "title": "Compare números além do limite do ponto flutuante",
    "source": "O poder de combate do nível 3063 aparece como cerca de 1.58×10³⁰⁸ J. No nível 3064, aparece cerca de 2.00×10³⁰⁸ J. A tela mostra os dois. Em ponto flutuante de precisão dupla, só o primeiro pode ser representado como valor finito.\n\n## Coloque o maior termo em evidência {#learn}\nO jogo pode guardar a soma de danos imensos em escala logarítmica. Se m e s são, nessa ordem, o maior e o menor logaritmo na base 10 de dois valores positivos, a soma original é 10^m × (1 + 10^(s−m)). Tomando o logaritmo dos dois lados, obtemos m + log₁₀(1 + 10^(s−m)). Ao colocar o maior termo em evidência, a potência de 10 dentro dos parênteses fica em 1 ou menos.\n\nNum exemplo com dados de teste, somar dois valores de dano de 10¹⁵ dá logaritmo 15 + log₁₀(2) ≈ 15,30103 e total exibido de 2.00×10¹⁵. Somando mais 1, o resultado matemático é 2.000.000.000.000.001. A precisão do logaritmo no jogo não distingue essa unidade, e a exibição fica igual. O total de dano e o poder de combate calculado pelo nível são valores diferentes.\n\n## Até onde cabe o valor em precisão dupla? {#try}\nEm [Procurar o limite da conversão](lesson:math-log-analysis), compare os logaritmos 308,2 e 308,3 dos níveis 3063 e 3064. Em ponto flutuante binário de precisão dupla, o maior valor finito é cerca de 1,79769×10³⁰⁸, cujo logaritmo na base 10 é cerca de 308,25472. Use esse limite para identificar qual potência de 10 ultrapassa o máximo.\n\nA notação científica do jogo calcula coeficiente e expoente diretamente do logaritmo. Assim, continua exibindo números abreviados depois do limite para representá-los como valores finitos. Ao comparar diferenças pequenas, considere tanto [o arredondamento da exibição](article:power-analysis#learn) quanto a precisão do logaritmo guardado.",
    "search": [
      "escala logarítmica",
      "estouro numérico",
      "precisão dupla",
      "ponto flutuante",
      "TOTAL DAMAGE",
      "soma",
      "máximo finito"
    ],
    "practice": {
      "cases": [
        "Nível 3063",
        "Nível 3064"
      ],
      "fields": [
        "Logaritmo na base 10",
        "Notação científica (J)",
        "Valor representável como número finito"
      ],
      "question": "Qual valor ultrapassa o limite da precisão dupla ao converter o logaritmo de volta?",
      "choices": [
        "Só o nível 3063",
        "Só o nível 3064",
        "Os dois"
      ],
      "correct": 1,
      "hint": "O logaritmo na base 10 do máximo finito é cerca de 308,25472. Compare os dois valores com ele.",
      "explanation": "308,2, do nível 3063, cabe no intervalo. 308,3, do nível 3064, ultrapassa o limite."
    },
    "sourceRevision": "d73fb36f79ac822ab75ca3a042d793e3d9d2ede11c3c49188b3af502bb6a3141"
  },
  {
    "id": "math-towers-intro",
    "title": "Cem zeros em uma palavra",
    "source": "Um 1 seguido por 100 zeros. Basta perder a conta uma vez para escrever outro número. Existe um nome curto até para esse número comprido.\n\n## O que é um googol? {#learn}\n10¹⁰⁰, isto é, 1 multiplicado por 10 cem vezes, se chama googol. Com o 1 inicial, são 101 algarismos. A contagem diz quanto espaço o número ocupa, e o expoente abrevia sua grandeza.\n\n## Veja o que muda do nível 980 para o 981 {#try}\n[Ver o poder de combate chegar a um googol](lesson:math-towers-intro). No nível 980, o valor ainda é menor que 10¹⁰⁰. No nível 981, a notação científica mostra 1.00×10¹⁰⁰ J. No formato de números grandes em japonês, aparece “1グーゴル J”, ou 1 googol J.\n\nDepois de ver a exibição, conte os zeros e o total de algarismos separadamente. 10³, por exemplo, é 1.000, com 3 zeros e 4 algarismos. Para praticar com um número menor, comece por [ler um bilhão em formatos diferentes](article:power-intro#learn).",
    "search": [
      "googol",
      "10 elevado a 100",
      "números gigantes",
      "formato japonês",
      "101 algarismos",
      "poder de combate"
    ],
    "practice": {
      "cases": [
        "Nível 980",
        "Nível 981"
      ],
      "fields": [
        "Notação científica (J)",
        "Números grandes em japonês (J)",
        "Algarismos da parte inteira"
      ],
      "question": "Quantos algarismos tem a parte inteira do poder de combate do nível 981?",
      "choices": [
        "100 algarismos",
        "101 algarismos",
        "102 algarismos"
      ],
      "correct": 1,
      "hint": "A quantidade de zeros é igual ao expoente. Conte também o 1 inicial.",
      "explanation": "Um 1 e 100 zeros dão 101 algarismos. Esse número é um googol."
    },
    "sourceRevision": "8cbc84fca44a6d044b664263498a059159e3cf62dae37ca6f99da406da3edc9e"
  },
  {
    "id": "math-towers-use",
    "title": "Leia a torre de potências a partir do topo",
    "source": "Veja uma expressão com quatro números 2 empilhados e decida por onde começar. Com os mesmos quatro números, trocar os parênteses muda bastante o resultado.\n\n## Troque os parênteses e confira o valor {#try}\nEm [Comparar dois jeitos de agrupar](lesson:math-towers-use), confira os resultados. Descubra qual corresponde ao agrupamento pela direita e veja também “2↑↑4”, que representa uma torre de quatro números 2.\n\nNa notação com setas do poder de combate, às vezes aparece um decimal, como em 10↑2.3. O jogo usa um expoente real arredondado para mostrar o poder de combate. Leia a torre de expoentes inteiros conforme a definição dela.\n\n## O que muda ao agrupar pela direita? {#learn}\nPara calcular 2^(2^(2^2)), comece no topo e faça 2^2=4. Abaixo vem 2^4=16. No fim, 2^16 dá 65.536. Agrupando pela esquerda, ((2^2)^2)^2 dá 256. Em uma torre de potências sem parênteses, a convenção é agrupar pela direita.\n\nUma seta indica potência, então 10↑100 é 10¹⁰⁰. Outro número enorme com base 10 é o googolplex, 10^(10^100). Eleva-se o 10 de baixo ao expoente de um googol.",
    "search": [
      "torre de potências",
      "associação à direita",
      "parênteses",
      "notação de setas",
      "googolplex",
      "potência"
    ],
    "practice": {
      "cases": [
        "Agrupar pela esquerda",
        "Agrupar pela direita"
      ],
      "fields": [
        "Resultado do cálculo",
        "Notação de tetração"
      ],
      "question": "Quanto dá a torre de quatro números 2 agrupada pela direita?",
      "choices": [
        "16",
        "256",
        "65.536"
      ],
      "correct": 2,
      "hint": "Calcule primeiro o 2² mais à direita. Use 4 como expoente do próximo 2.",
      "explanation": "2^(2^(2²))=2¹⁶=65.536. Agrupando pela esquerda, dá 256."
    },
    "sourceRevision": "4ae74476127b06e7768c758c60f983e834a6eb764af3456d004b067d0d2b9c39"
  },
  {
    "id": "math-towers-analysis",
    "title": "Quantos algarismos aparecem ao subir mais uma altura?",
    "source": "2↑↑4 vale 65.536. Acrescente outro nível à torre e 65.536 vira expoente. Antes de tentar escrever o próximo número inteiro, calcule quantos algarismos serão necessários.\n\n## Acrescente uma nova base embaixo {#learn}\nPara definir a tetração de altura inteira, tome uma base inteira b a partir de 2. Na altura 0, T(0)=1. Ao subir uma unidade, T(n+1)=b^(T(n)). Na base 2, as alturas 3, 4 e 5 dão 16, 65.536 e 2^65536. Com mais uma seta, 2↑↑↑3=2↑↑(2↑↑2)=65.536 e 2↑↑↑4=2↑↑65536. Dá para usar a segunda expressão sem escrever o número expandido.\n\nO logaritmo na base 10 de 2^65536 é 65.536×log₁₀(2), cerca de 19.728,3018. Para contar os algarismos de um inteiro positivo, descarte a parte fracionária do logaritmo e some 1. São 19.729 algarismos.\n\n## Alturas inteiras e fracionárias {#try}\nEm [Conferir os algarismos da altura 5](lesson:math-towers-analysis), exiba a altura 5 a partir do logaritmo. Veja depois o poder de combate 100, exibido como “2↑↑3.45”. O valor 100 fica entre as alturas 3 e 4. O jogo encontra a altura fracionária por interpolação.\n\nEntre as alturas 0 e 1, o jogo usa T(r)=1+r. Depois estende a curva por T(h+1)=2^(T(h)). Percorrendo o cálculo ao contrário, dá para obter a altura de um valor. Na altura 0,5, o valor é 1,5. Trocar a curva inicial por 1+r² preserva as alturas inteiras, mas dá 1,25 na altura 0,5. Definir as alturas inteiras e preencher os intervalos são duas escolhas.",
    "search": [
      "tetração",
      "setas de Knuth",
      "hiperoperações",
      "torre de potências",
      "superlogaritmo",
      "recursão",
      "algarismos",
      "interpolação"
    ],
    "practice": {
      "cases": [
        "100",
        "2↑↑5"
      ],
      "fields": [
        "Notação de tetração",
        "Logaritmo na base 10",
        "Algarismos em base dez"
      ],
      "question": "Quantos algarismos tem 2↑↑5 escrito como um inteiro em base dez?",
      "choices": [
        "19.728 algarismos",
        "19.729 algarismos",
        "65.536 algarismos"
      ],
      "correct": 1,
      "hint": "2↑↑5 é 2 elevado a 65.536. Some 1 à parte inteira do logaritmo na base 10.",
      "explanation": "65.536×log₁₀(2) ≈ 19.728,30. O total é 19.729 algarismos."
    },
    "sourceRevision": "eb6179104f5e30f9bcdb58375e11cce438c8abf499b916f6ca5883e6f0421330"
  },
  {
    "id": "math-chance-intro",
    "title": "O mesmo sorteio sempre dá a mesma contagem?",
    "source": "Faça 16 sorteios com as mesmas opções e regras. Se repetir com outra semente, cada opção vai sair o mesmo número de vezes? Com 16 tentativas, dá para comparar as contagens na hora.\n\n## Compare dois sorteios pequenos {#try}\nEm [Trocar a semente e sortear 16 vezes em cada caso](lesson:math-chance-intro), compare as sementes 27 e 28 mantendo os pesos. A receita sai 9 vezes num caso e 14 no outro. Com as mesmas opções e regras, a semente muda a sequência de números usada no sorteio.\n\nPara reproduzir um resultado, selecione a mesma semente outra vez. Ao [refazer um labirinto a partir da semente](article:maze-intro#learn), também repita o valor inicial e as condições do método.\n\n## Qual opção tem mais chance? {#learn}\nNa prática, há dois grupos, gerador e receita, com pesos 2 e 6. A receita fica com 6 partes do total de 8. A probabilidade de ela sair em um sorteio é 6÷8, ou 75%.\n\nEsse percentual é a chance a cada sorteio. Para saber quantas vezes a receita sai em 16 tentativas, realize o sorteio e conte. Com peso 0, o grupo sai das opções.",
    "search": [
      "probabilidade",
      "proporção",
      "sorteio",
      "números aleatórios",
      "peso",
      "semente",
      "receita"
    ],
    "practice": {
      "cases": [
        "Semente 27",
        "Semente 28"
      ],
      "fields": [
        "Número de tentativas",
        "Gerador 1",
        "Gerador 2",
        "Receita",
        "Probabilidade teórica da receita (%)"
      ],
      "question": "Com qual semente a receita saiu mais vezes nas 16 tentativas?",
      "choices": [
        "Semente 27",
        "Semente 28",
        "A mesma contagem"
      ],
      "correct": 1,
      "hint": "Os pesos são iguais. Olhe só quantas vezes saiu a receita.",
      "explanation": "Na semente 27, foram 9 vezes. Na 28, 14. A contagem pode variar com a mesma probabilidade."
    },
    "sourceRevision": "285aef56269b0af97c492b194fe14ab3e521afc4f75093f1237fb4ed444edfdc"
  },
  {
    "id": "math-chance-use",
    "title": "Que fração do sorteio cabe a cada peso?",
    "source": "Dois geradores e uma receita. Com três opções, dá vontade de apostar que a receita sai uma vez em três. Neste sorteio, primeiro escolhemos o tipo.\n\n## Separe o grupo das opções dentro dele {#learn}\nCom peso 2 para geradores e 6 para receitas, os geradores como grupo recebem 2÷8, ou 25%. A receita recebe 6÷8, ou 75%. Os dois geradores dividem 25%, ficando cada um com 12,5%. Com pesos 4 e 4, cada gerador recebe 25% e a receita, 50%.\n\nImagine atribuir 0 e 1 ponto aos geradores e 6 à receita. Com pesos 2 e 6, o valor esperado é 0×0,125 + 1×0,125 + 6×0,75 = 4,625 pontos. É uma referência para a média após muitos sorteios. Em um só sorteio, você pode obter 0, 1 ou 6 pontos.\n\n## Mude apenas os pesos {#try}\nEm [Sortear com dois pares de pesos](lesson:math-chance-use), mantenha as opções e a semente e teste pesos 2 e 6, depois 4 e 4. Calcule a probabilidade da receita antes de comparar com a frequência observada. Em [pesos do Jogo livre](article:free-play#generation), há também um ajuste por opção.\n\nPara resumir vários resultados, você pode usar média ou mediana. Com cinco registros de 0, 1, 1, 2 e 12, a média é 3,2 e a mediana, o valor central em ordem, é 1. A média incorpora o resultado maior no total. A mediana indica diretamente qual resultado fica no meio.",
    "search": [
      "sorteio ponderado",
      "condicional",
      "probabilidade",
      "valor esperado",
      "média",
      "mediana",
      "gerador",
      "receita"
    ],
    "practice": {
      "cases": [
        "Pesos 2 e 6",
        "Pesos 4 e 4"
      ],
      "fields": [
        "Número de tentativas",
        "Gerador 1",
        "Gerador 2",
        "Receita",
        "Probabilidade teórica da receita (%)"
      ],
      "question": "Com peso 2 para geradores e 6 para a receita, qual é a probabilidade teórica da receita?",
      "choices": [
        "25%",
        "50%",
        "75%"
      ],
      "correct": 2,
      "hint": "Some os pesos e divida o peso da receita pelo total.",
      "explanation": "6÷(2+6)=0,75. A probabilidade teórica da receita é de 75%."
    },
    "sourceRevision": "b8d76a4d70f79638e30890e03fe658dfd10a134c9e7ad876a1f156d5445fb0fa"
  },
  {
    "id": "math-chance-analysis",
    "title": "Quantos acertos podemos esperar em 128 sorteios?",
    "source": "Em 128 sorteios com os mesmos pesos, a receita saiu 90 vezes com uma semente e 101 com outra. Para comparar com os 96 do cálculo, vale conhecer a média e a dispersão dos resultados.\n\n## Estime a contagem com a distribuição binomial {#learn}\nSuponha probabilidade p constante e tentativas independentes. Se I vale 1 no sucesso e 0 na falha, sua média é p e a variância é p(1−p). Como I² é igual a I, a variância pode ser calculada como p−p². Em n tentativas, o número de sucessos K soma as variáveis I. Se forem independentes, somamos as variâncias. A distribuição binomial tem média np e variância np(1−p).\n\nConte a saída da receita como sucesso. Com p=0,75 e n=128, a média é 96 e a variância é 24. O desvio padrão é a raiz quadrada da variância, aproximadamente 4,90 sorteios. “Sucesso” aqui é um nome para o resultado que estamos contando.\n\n## Observe o efeito de fazer mais sorteios {#try}\nEm [Comparar registros de 16 e 128 tentativas](lesson:math-chance-analysis), teste as sementes 27 e 28. Para a mesma semente, os 16 primeiros resultados são o início da sequência de 128. Calcule primeiro a média teórica para os pesos 2 e 6 e observe quanto o valor exibido ficou distante.\n\nO jogo usa números pseudoaleatórios definidos pela semente. A independência do modelo ideal é uma hipótese. As duas sequências observadas mostram a variação daqueles sorteios. Anote por que escolheu a semente e quantas tentativas fez para analisar as diferenças.",
    "search": [
      "distribuição binomial",
      "valor esperado",
      "desvio padrão",
      "variância",
      "números pseudoaleatórios",
      "tentativas",
      "observação"
    ],
    "practice": {
      "cases": [
        "Semente 27, 16 tentativas",
        "Semente 27, 128 tentativas",
        "Semente 28, 128 tentativas"
      ],
      "fields": [
        "Número de tentativas",
        "Gerador 1",
        "Gerador 2",
        "Receita",
        "Probabilidade teórica da receita (%)"
      ],
      "question": "Com 75% de probabilidade, qual é a contagem esperada da receita em 128 sorteios?",
      "choices": [
        "90 vezes",
        "96 vezes",
        "101 vezes"
      ],
      "correct": 1,
      "hint": "Converta a probabilidade de uma tentativa em decimal e multiplique por 128.",
      "explanation": "128×0,75=96. As duas sementes deram as contagens observadas de 90 e 101."
    },
    "sourceRevision": "af893700df14d4b124695cb04a7fcd3f3dcb5da79086440adf4261c7d5d02ede"
  },
  {
    "id": "math-combinations-intro",
    "title": "Três ajustes formam o nível da masmorra",
    "source": "No BlockDim, escolha uma dimensão e depois combine três blocos. Trocar um bloco já pode mudar o nível da masmorra. Antes de jogar, tente prever o que a tela vai mostrar.\n\n## Some os ajustes ao nível de base {#learn}\nNa prática, a dimensão A começa no nível 1. Com ajustes de 20, 10 e 18 e NESTED 1, temos 1+20+10+18, ou nível 49. Ao trocar o ajuste do meio por 12, o total sobe 2, para 51.\n\nNESTED começa em 1 e soma 2.600 a cada aumento de uma unidade. Com a mesma combinação e NESTED 2, o nível é 2.651. Se a soma de base e ajustes for menor que 1, o nível fica em 1.\n\n## Troque só o bloco do meio {#try}\nEm [Trocar o ajuste de um bloco](lesson:math-combinations-intro), mantenha a dimensão e os blocos das pontas. Compare os valores 10 e 12 no meio e confira o nível de 12 com NESTED 1.\n\nEm [Escolher uma combinação](article:block-dim#dimensions), profundidade e terreno podem mudar junto com o nível. Olhe primeiro só o nível para acompanhar o efeito de cada ajuste.",
    "search": [
      "BlockDim",
      "combinação",
      "ajuste de nível",
      "dimensão",
      "nível de base",
      "NESTED"
    ],
    "practice": {
      "cases": [
        "Ajuste do meio = 10",
        "Ajuste do meio = 12"
      ],
      "fields": [
        "Nível em NESTED 1",
        "Nível em NESTED 2"
      ],
      "question": "Com NESTED 1 e o ajuste do meio em 12, qual é o nível?",
      "choices": [
        "Nível 49",
        "Nível 51",
        "Nível 2.651"
      ],
      "correct": 1,
      "hint": "Some 20, 12 e 18 ao nível de base 1 da dimensão A.",
      "explanation": "1+20+12+18=51. Em NESTED 2, somamos mais 2.600."
    },
    "sourceRevision": "2b2efa130501f5137cf2faadf038020f3be99a833142a962d26f676aa67e29d0"
  },
  {
    "id": "math-combinations-use",
    "title": "Quantas combinações dá para escolher?",
    "source": "Três opções no primeiro campo, duas no segundo e três no último. Antes de anotar tudo no papel, fixe a primeira escolha e conte quantas maneiras sobram de completar.\n\n## Cada escolha abre novos caminhos {#learn}\nSe fixar a primeira opção, para cada uma das 2 no meio há 3 no fim, totalizando 2×3=6. Para as 3 opções iniciais, são 3×6=18. Quando o mesmo número de opções continua a cada etapa, multiplique o número de escolhas em cada campo.\n\nNo primeiro campo da prática, dois blocos têm ajuste de nível 20. As duas peças contam separadamente ao escolher. Ao contar os níveis que podem sair, as duas às vezes geram o mesmo número.\n\n## Conte as escolhas e os resultados {#try}\nEm [Contar as combinações dos três campos](lesson:math-combinations-use), veja as opções de cada campo. Quantas combinações há escolhendo uma de cada um? Para contar só os níveis diferentes, agrupe resultados iguais.\n\nNum labirinto, a contagem também depende da situação. Para dois pontos afastados 3 na horizontal e 4 na vertical, o teorema de Pitágoras dá distância 5 em linha reta. Numa grade sem paredes, andar só para cima, baixo e lados exige 3+4=7 passos. Em [distância mínima em um labirinto](article:maze-use#learn), as paredes também contam. No alcance da espada, considere distância, paredes e até 60 graus para cada lado da frente.",
    "search": [
      "princípio multiplicativo",
      "produto cartesiano",
      "combinação",
      "número de opções",
      "teorema de Pitágoras",
      "distância",
      "ângulo",
      "BlockDim"
    ],
    "practice": {
      "cases": [
        "Contar as opções nos três campos"
      ],
      "fields": [
        "Opções no primeiro campo",
        "Opções no segundo campo",
        "Opções no terceiro campo",
        "Combinações"
      ],
      "question": "Quantas maneiras há de escolher uma opção em cada campo?",
      "choices": [
        "8 combinações",
        "12 combinações",
        "18 combinações"
      ],
      "correct": 2,
      "hint": "Conte as duas peças de ajuste 20 como opções separadas.",
      "explanation": "Para cada opção do primeiro campo, há 2×3 opções restantes. São 3×2×3=18 combinações."
    },
    "sourceRevision": "1e399a854fbbe229e5215fe594af39fda52c4a940815b34278692620dc6d8c1c"
  },
  {
    "id": "math-combinations-analysis",
    "title": "A combinação mais próxima do nível 50",
    "source": "O alvo é nível 50. Na dimensão A da prática, 49 e 51 são os resultados mais próximos. Ambos ficam a um nível de distância do alvo.\n\n## Ordene primeiro as somas de dois campos {#learn}\nNa busca pelo nível atual, o jogo primeiro fixa NESTED e a faixa de dimensão. Nessa faixa, subtrai do alvo o nível de base da dimensão e a contribuição de NESTED. O resto é a meta para os três ajustes.\n\nEm seguida, ordena as somas dos ajustes dos campos 2 e 3. Desconte o ajuste do primeiro campo e imagine o restante caindo entre dois valores da lista. Compare o valor logo antes e o logo depois para achar a menor diferença. Se cair num extremo, olhe só o lado que existir. Faça isso para cada opção do primeiro campo e você obtém a menor diferença sem listar todas as trincas.\n\nNa prática, as somas dos dois últimos campos, sem repetições, são 18, 20, 28, 30 e 32. Tire a base 1 e o ajuste 20 do alvo 50 e sobram 29. Compare 28 e 30. A busca binária divide o intervalo ao meio a cada passo para encontrar rapidamente os dois lados do ponto de inserção.\n\n## Veja o empate e uma solução fora da faixa {#try}\nEm [Procurar a menor diferença na dimensão fixa](lesson:math-combinations-analysis), experimente alvo 50. Entre as 18 combinações, nenhuma dá 50. Duas dão 49, e quatro dão 51. Mudar o número fornecido ao sorteio pode mudar o nível que sai. A diferença absoluta continua sendo 1. O jogo pesa o sorteio pelo número de combinações dos ajustes empatados.\n\nNum catálogo de exemplo, as bases de A e B são 1 e 101 e os ajustes disponíveis são somente −1, 0 e 0. Para alvo 100, se A estiver fixada, o menor nível permitido é 1 e a combinação dá 1. Se escolher B à mão, dá 100. Leia a busca do nível atual como o resultado da dimensão fixada de início.",
    "search": [
      "otimização com restrições",
      "busca binária",
      "soma de pares",
      "diferença absoluta",
      "nível atual",
      "empate",
      "BlockDim"
    ],
    "practice": {
      "cases": [
        "Valor de sorteio 0",
        "Valor de sorteio 0,75"
      ],
      "fields": [
        "Nível escolhido",
        "Diferença em relação ao alvo",
        "Diferença absoluta"
      ],
      "question": "Qual é a menor diferença absoluta em relação ao nível 50 nesta dimensão fixa?",
      "choices": [
        "0",
        "1",
        "2"
      ],
      "correct": 1,
      "hint": "Conte a distância até o alvo, tanto para cima quanto para baixo.",
      "explanation": "49 e 51 ficam a 1 do alvo. Nenhuma combinação desta dimensão dá nível 50."
    },
    "sourceRevision": "59b8a057cac7617d0c8bc58232ab7c9d9f22bfa8157519afe38ff6ccd2d2676e"
  },
  {
    "id": "audio-wave-intro",
    "title": "Conte as ondas para saber se o som é grave ou agudo",
    "source": "## Compare dois sons com a mesma duração {#try}\n\nAntes de ouvir, abaixe o volume do dispositivo. Se o som causar incômodo, pare a reprodução. Você também pode comparar as formas de onda em silêncio.\n\nColoque lado a lado um som grave e um agudo de mesma duração. Em qual deles a distância entre duas cristas é menor? Comece olhando o mesmo trecho das duas formas de onda.\n\n[Comparar duas ondas](lesson:audio-wave-intro)\n\n## Quantas vezes a onda se repete em um segundo? {#learn}\n\nQuando você puxa e solta um elástico, ele oscila para os dois lados da posição de repouso. As vibrações de instrumentos e alto-falantes também viajam pelo ar até o ouvido. A frequência conta quantas vezes uma vibração se repete em um segundo e é medida em hertz (Hz).\n\nNo experimento, o som mais grave tem 500 Hz e o mais agudo, 1.000 Hz. O agudo se repete duas vezes mais no mesmo intervalo. Dobrar a frequência dá um intervalo de uma oitava. A altura da onda no gráfico é a amplitude. Ela pode mudar sem mudar a rapidez das repetições.",
    "search": [
      "altura do som",
      "frequência",
      "hertz",
      "vibração",
      "oitava",
      "onda senoidal"
    ],
    "practice": {
      "cases": [
        "500 Hz",
        "1.000 Hz"
      ],
      "fields": [
        "Frequência (Hz)",
        "Período (ms)",
        "Forma de onda (amplitude de −0,12 a +0,12)"
      ]
    },
    "sourceRevision": "38b0440218c5c595acea703c15090275595f50cd4050489c35ebee5b26f39866"
  },
  {
    "id": "audio-wave-use",
    "title": "Por que instrumentos com a mesma nota soam diferentes?",
    "source": "## Ondas que se sobrepõem no mesmo som {#learn}\n\nUma flauta e um instrumento de cordas podem tocar a mesma nota e soar diferentes. Um dos fatores do timbre é quanto de cada componente de frequência entra no som.\n\nImagine somar ondas de 1.000 Hz e 1.500 Hz a uma onda de 500 Hz. A frequência fundamental é 500 Hz. Os harmônicos têm o dobro e o triplo dessa frequência. A forma de onda combinada ainda se repete no período de 500 Hz. O timbre também depende de como o som começa, entre outros fatores.\n\nO áudio digital é uma sequência de valores medidos em intervalos regulares. A amostragem define quando medir a onda. A quantização arredonda cada valor para um nível que pode ser gravado.\n\n## Mude o som mantendo 500 Hz {#try}\n\nPara ouvir a comparação, abaixe o volume do dispositivo primeiro. Se preferir olhar o gráfico, preste atenção a 500 Hz e às outras duas frequências. O que mudou nas pistas de altura e no formato da onda quando os harmônicos entraram? A intensidade do sinal como um todo também pode mudar. Na parte de ouvir, vale a sua preferência.\n\n[Comparar uma onda com e sem harmônicos](lesson:audio-wave-use)  \n[Medição por frequência](article:eq-analysis#learn)",
    "search": [
      "harmônico",
      "frequência fundamental",
      "timbre",
      "espectro",
      "amostragem",
      "quantização"
    ],
    "practice": {
      "cases": [
        "Onda fundamental",
        "Onda com harmônicos"
      ],
      "fields": [
        "Frequência fundamental (Hz)",
        "Amplitude a 500 Hz",
        "Amplitude a 1.000 Hz",
        "Amplitude a 1.500 Hz",
        "Forma de onda (amplitude de −0,12 a +0,12)"
      ],
      "question": "O que ficou igual na onda original e na onda com harmônicos?",
      "choices": [
        "A frequência fundamental",
        "Todos os componentes de frequência",
        "A forma da onda"
      ],
      "correct": 0,
      "hint": "Confira o valor de 500 Hz. Depois compare 1.000 Hz e 1.500 Hz.",
      "explanation": "A frequência fundamental é 500 Hz nos dois casos. Os harmônicos mudam a forma da onda."
    },
    "sourceRevision": "b41b1ae8a8d00e01b51a015af789fb5a1d2a936c293ad174c5889c95605ebca4"
  },
  {
    "id": "audio-wave-analysis",
    "title": "Dá para adivinhar a frequência original só pelas amostras?",
    "source": "## Inverta o sinal e os pontos vão coincidir {#try}\n\nAo amostrar uma senoide de 30 kHz a 48 kHz, os valores parecem vir de outra frequência. Compare os gráficos de 30 kHz e 18 kHz no mesmo intervalo. As curvas mostram as ondas contínuas e os pontos mostram as amostras. No mesmo instante de amostragem, um ponto é o reflexo do outro no eixo horizontal. O experimento não toca som.\n\n[Investigar o dobramento da frequência](lesson:audio-wave-analysis)\n\n## O que se perde ao medir 48.000 vezes por segundo? {#learn}\n\nA 48.000 medições por segundo, o instante da enésima amostra é n/48000 segundos. Como 30.000 = 48.000−18.000, sin(2π×30000n/48000) pode ser escrito como sin(2πn−2π×18000n/48000). Para todo n inteiro, isso equivale a −sin(2π×18000n/48000). O módulo da amplitude indica um componente de 18 kHz em ambos os casos.\n\nQuando a frequência de uma onda contínua aparece como outra nas amostras, ocorre aliasing. A frequência de Nyquist é metade da taxa de amostragem, 24 kHz neste exemplo. Na gravação, um filtro atenua componentes acima do limite antes da amostragem. Esse limite é da medição. A audição tem seus próprios limites.",
    "search": [
      "aliasing",
      "dobramento",
      "frequência de Nyquist",
      "taxa de amostragem",
      "Fourier",
      "30 kHz",
      "18 kHz"
    ],
    "practice": {
      "cases": [
        "Amostrar 30 kHz",
        "Comparar com a onda de 18 kHz"
      ],
      "fields": [
        "Frequência indicada pelas amostras (Hz)",
        "Maior diferença após inverter o sinal",
        "Senoide e pontos de amostragem"
      ],
      "question": "Para qual frequência 30 kHz sofre aliasing ao ser amostrada a 48 kHz?",
      "choices": [
        "6 kHz",
        "18 kHz",
        "24 kHz"
      ],
      "correct": 1,
      "hint": "Escreva 30.000 como 48.000−18.000 e veja o que sobra nas amostras.",
      "explanation": "As amostras de 30 kHz coincidem com as da senoide de 18 kHz com o sinal invertido."
    },
    "sourceRevision": "81d9641fddbe86b8478ba50c8d5d78a268364e55cbf8fbba33ad1bae7a6182bb"
  },
  {
    "id": "audio-level-intro",
    "title": "O que muda no som quando a onda fica maior?",
    "source": "## Compare amplitudes aos poucos {#try}\n\nAbaixe o volume do dispositivo antes de ouvir. Se o som incomodar, pare na hora. Também dá para comparar apenas as formas de onda e os números.\n\nOs dois sons curtos têm a mesma frequência, 1.000 Hz. Compare as ondas na mesma escala. Os picos aparecem nos mesmos instantes, mas um deles é mais alto.\n\n[Ver a intensidade do som na forma de onda](lesson:audio-level-intro)\n\n## Amplitude e volume {#learn}\n\nA amplitude mede quanto a onda se afasta da posição de referência. As amplitudes destes sons são 0,05 e 0,10. O segundo sinal é mais forte. Ao ouvir na mesma frequência, você pode perceber a diferença de volume.\n\nPara baixar só a música, use o volume do Reprodutor de música. Para baixar também os efeitos da aventura, use o volume geral nas Configurações. [Comandos do Reprodutor de música](article:music#player) · [Configurações de volume](article:settings#options)",
    "search": [
      "amplitude",
      "volume",
      "forma de onda",
      "som baixo",
      "pico",
      "teste de áudio"
    ],
    "practice": {
      "cases": [
        "Amplitude 0,05",
        "Amplitude 0,10"
      ],
      "fields": [
        "Frequência (Hz)",
        "Amplitude máxima da onda",
        "Forma de onda (amplitude de −0,12 a +0,12)"
      ]
    },
    "sourceRevision": "65b2ca6a4398c3dc2e176cfcdb36c44f6f5dba31ca52335cf01c8464f0b0c20e"
  },
  {
    "id": "audio-level-use",
    "title": "Se a amplitude dobra, quantos decibéis mudam?",
    "source": "## Compare a mesma onda por números {#try}\n\nUse o som de 1.000 Hz e compare a amplitude 0,10 com a referência 0,05. Confira o ponto mais alto da onda e encontre a razão. Se também quiser ouvir, abaixe o volume do dispositivo primeiro.\n\n[Medir a razão entre as duas amplitudes](lesson:audio-level-use)\n\n## De onde vêm 6 dB e 3 dB? {#learn}\n\nPara expressar uma razão em decibéis (dB), defina o que está comparando e a referência. A razão de amplitudes é 0,10 ÷ 0,05 = 2, então 20 × log₁₀(2) ≒ 6,02 dB. Um valor positivo significa amplitude maior que a referência.\n\nPara ondas sonoras de mesma forma no mesmo meio, a intensidade é proporcional ao quadrado da amplitude de pressão. Dobrar a amplitude quadruplica a intensidade. O cálculo 10 × log₁₀(4) ≒ 6,02 dB dá o mesmo resultado. Dobrar apenas a intensidade dá 10 × log₁₀(2) ≒ 3,01 dB.\n\nAo pausar a aventura, as opções da trilha padrão e da música do usuário permitem abaixar o volume ou parar. Você pode observar separadamente se o som fica inaudível e se a posição da faixa fica parada. [Configurações de som e pausa](article:settings#options)",
    "search": [
      "decibéis",
      "dB",
      "razão de amplitudes",
      "razão de intensidades",
      "máximo",
      "atenuação"
    ],
    "practice": {
      "cases": [
        "Amplitude 0,05",
        "Amplitude 0,10"
      ],
      "fields": [
        "Amplitude do sinal original",
        "Mudança em relação à referência (dB)",
        "Forma de onda (amplitude de −0,12 a +0,12)"
      ],
      "question": "Com amplitude 0,05 como referência, aproximadamente quantos dB a amplitude 0,10 tem a mais?",
      "choices": [
        "+3,01 dB",
        "+6,02 dB",
        "−6,02 dB"
      ],
      "correct": 1,
      "hint": "Calcule a razão entre as amplitudes e multiplique seu logaritmo na base 10 por 20.",
      "explanation": "A razão de amplitudes é 2. Logo, 20 × log₁₀(2) ≒ 6,02 dB."
    },
    "sourceRevision": "dff10d92453ce53261e1b684805522a33f3686262f0c70364be22fd361d12820"
  },
  {
    "id": "audio-level-analysis",
    "title": "O nível digital revela a pressão sonora no ouvido?",
    "source": "## Cada medida em dB tem sua referência {#learn}\n\nO pico de amostra é o maior valor absoluto entre as amostras. Com amplitude 1 de referência, um pico de 0,10 dá 20 × log₁₀(0,10) = −20 dBFS. A referência do dBFS é a amplitude máxima definida para o áudio digital, ou fundo de escala. Para medir pressão do som no ar, dB SPL usa a referência de 20 µPa. LUFS mede a sonoridade de áudio digital com regras de ponderação por frequência e de intervalo de medição.\n\nMesmo com o mesmo áudio digital, trocar o aparelho ou o volume muda a pressão sonora no ouvido. Para estimar essa pressão a partir do valor digital, é preciso conhecer o aparelho, a posição de medição e outras condições.\n\n## Examine uma onda com o topo plano {#try}\n\nNum exemplo ilustrativo, cortamos uma onda de amplitude 0,12 nos limites de ±0,10. Compare a onda original com o topo recortado e ache onde o valor mudou. Esse corte se chama clipping. A nova forma de onda pode ter frequências ausentes na original. Observe o exemplo sem som.\n\n[Investigar o limite e as unidades da onda](lesson:audio-level-analysis)  \n[O pico entre as amostras](article:audio-dynamics-analysis#learn)",
    "search": [
      "dBFS",
      "dB SPL",
      "LUFS",
      "clipping",
      "pressão sonora",
      "sonoridade",
      "pico"
    ],
    "practice": {
      "cases": [
        "Forma de onda original",
        "Exemplo cortado em ±0,10"
      ],
      "fields": [
        "Amplitude máxima da onda",
        "Pico de amostra (dBFS)",
        "Forma de onda (amplitude de −0,12 a +0,12)"
      ],
      "question": "Dá para calcular o dB SPL no ouvido usando apenas o valor de −20 dBFS da onda?",
      "choices": [
        "São necessários o aparelho e a posição da medição, entre outras condições",
        "Sempre −20 dB SPL",
        "Sempre 20 dB SPL"
      ],
      "correct": 0,
      "hint": "Com o mesmo áudio digital, o que muda se você alterar o volume do dispositivo?",
      "explanation": "A referência de dBFS é a amplitude digital máxima. A pressão sonora depende do aparelho, do volume e da posição, entre outros fatores."
    },
    "sourceRevision": "0ad2c0de41c3fdcda18f0813967eb63d6cd83789fd6cd01810d6b0f4ee0472b3"
  },
  {
    "id": "audio-deesser-intro",
    "title": "Encontre o som agudo que aparece só por um instante",
    "source": "## Ouça quando o agudo se destaca {#try}\n\nAbaixe o volume do dispositivo antes de reproduzir. Pode parar assim que um som incomodar. Também dá para conferir os valores da frequência alta sem reproduzir áudio.\n\nUm agudo curto se sobrepõe a um som grave contínuo. Alterne o processamento e procure onde a diferença aparece. Ao olhar os dois componentes separadamente, você vê que o grave continua lá.\n\n[Comparar o momento em que o agudo aparece](lesson:audio-deesser-intro)\n\n## Suavize o “s” na voz {#learn}\n\nNo canto, o sopro de sons como o “s” e o “ch” às vezes se destaca. Chamamos esses sons de sibilantes. O de-esser atenua a faixa aguda escolhida quando ela se sobressai. O som sintético da prática deixa observar o agudo que surge no meio de um grave.\n\nAbra o de-esser em Qualidade do som no Reprodutor de música. Quando o incômodo dura só um instante, procure a faixa e o trecho que se destacam antes de abaixar o volume da música toda. [Qualidade do som no Reprodutor de música](article:music#effects)",
    "search": [
      "de-esser",
      "sibilância",
      "som de s",
      "agudo",
      "teste de áudio",
      "banda"
    ],
    "practice": {
      "cases": [
        "Sem processamento",
        "Com de-esser"
      ],
      "fields": [
        "Mudança a 650 Hz (dB)",
        "Mudança a 6.500 Hz (dB)"
      ]
    },
    "sourceRevision": "311acebfaf52fe6fcc2876f9efc529dfb225942999c87b8beea1f795eb2fee9e"
  },
  {
    "id": "audio-deesser-use",
    "title": "Atenue o agudo só quando ele aparece",
    "source": "## Escolha quando o efeito deve agir {#learn}\n\nSe uma faixa sobressai na música inteira, você pode abaixá-la com o EQ. Para alguns trechos curtos, experimente o de-esser, que reage quando surge um componente daquela faixa.\n\nDepois de escolher a frequência que quer detectar, ajuste o limiar para iniciar a ação e o limite de redução. Com limiar mais baixo, o efeito reage a sons mais fracos. Ao diminuir a mistura, você mantém mais do som original. Alguns trechos precisam dos agudos. O melhor ajuste para ouvir depende da música.\n\n## Confira se o componente grave continua lá {#try}\n\nSe quiser ouvir, abaixe primeiro o volume do dispositivo. O som da prática sobrepõe dois agudos de 6.500 Hz, de durações diferentes, a um tom de 650 Hz. Mantenha o de-esser ligado e troque apenas o limiar de −27 dB para −20 dB. Os números indicam a variação em relação ao sinal sem processamento durante o agudo mais longo. Veja quanto o agudo baixou e confira também o grave. Você pode ouvir e decidir qual ajuste prefere.\n\n[Conferir se a faixa-alvo é atenuada](lesson:audio-deesser-use)  \n[Comparar a largura do EQ](article:eq-use#learn)",
    "search": [
      "de-esser",
      "EQ",
      "banda",
      "limiar",
      "limite de atenuação",
      "mistura"
    ],
    "practice": {
      "cases": [
        "Limiar de −27 dB",
        "Limiar de −20 dB"
      ],
      "fields": [
        "Mudança a 650 Hz (dB)",
        "Mudança a 6.500 Hz (dB)"
      ],
      "question": "Qual limiar atenuou mais o componente de 6.500 Hz?",
      "choices": [
        "Limiar de −27 dB",
        "Limiar de −20 dB",
        "Os dois dão o mesmo resultado"
      ],
      "correct": 0,
      "hint": "Procure a variação mais negativa em 6.500 Hz.",
      "explanation": "No limiar de −27 dB, 6.500 Hz cai cerca de 6 dB. No de −20 dB, cai cerca de 2,55 dB. O componente de 650 Hz varia aproximadamente 0,01 dB ou menos nos dois casos."
    },
    "sourceRevision": "a17a1f432f56f6bab8e633588c8061d694533cfe0af60bf8be1120bfbff142fc"
  },
  {
    "id": "audio-deesser-analysis",
    "title": "Dois agudos de mesma frequência podem sofrer reduções diferentes",
    "source": "## Da detecção até a atenuação {#learn}\n\nO de-esser do jogo extrai a faixa-alvo e acompanha a intensidade ao longo do tempo. A intensidade suavizada se chama envelope. Quando a detecção passa do limiar, a redução pedida cresce por “excesso × (1−1/razão)” até o limite. Para detecção de −16 dB, limiar de −27 dB, razão 4:1 e redução máxima de 6 dB, temos 11 × (1−1/4) = 8,25 dB. O limite deixa a redução pedida em 6 dB.\n\nA redução sobe durante o ataque. Depois que a detecção cai, ela volta ao normal durante a liberação. O processamento dinâmico do jogo ajusta um EQ de pico perto da faixa-alvo. Outras formas de de-esser reduzem o áudio inteiro ou só uma banda depois de separar as frequências. Se o dispositivo não der suporte ao processamento dinâmico, o jogo passa a um ajuste fixo da faixa.\n\n## Compare um agudo longo e um curto {#try}\n\nOs dois sons da prática sobrepõem a um grave de 650 Hz um agudo de 6.500 Hz com a mesma amplitude de pico. O agudo de 300 ms começa 450 ms depois do início da amostra. Ele leva 10 ms para subir e outros 10 ms para baixar. O agudo de 10 ms começa aos 960 ms e leva 2 ms para subir e outros 2 ms para baixar. Selecione uma duração para medir em silêncio as amplitudes antes e depois do processamento e ver a diferença.\n\nPara ouvir, abaixe primeiro o volume do dispositivo e compare “Tocar antes do processamento” com “Tocar após o processamento”. Use “Parar” para interromper a reprodução. O agudo longo cai cerca de 6 dB e o curto isolado, cerca de 0,41 dB. É difícil ouvir a diferença em um som tão curto. Confira também a medição a 6.500 Hz. Logo depois de um agudo longo, a redução ainda pode estar ativa e atenuar mais o próximo.\n\n[Medir e ouvir duas durações](lesson:audio-deesser-analysis)",
    "search": [
      "envelope",
      "ataque",
      "liberação",
      "razão",
      "Range",
      "redução de ganho",
      "divisão de bandas"
    ],
    "practice": {
      "cases": [
        "Agudo de 300 ms",
        "Agudo de 10 ms"
      ],
      "fields": [
        "Amplitude sem processamento",
        "Amplitude após processamento",
        "Mudança a 6.500 Hz (dB)"
      ],
      "question": "Sem redução que sobrou de outro som, qual dos dois é mais atenuado?",
      "choices": [
        "Agudo de 300 ms",
        "Agudo de 10 ms",
        "Os dois igualmente"
      ],
      "correct": 0,
      "hint": "O ataque é o tempo em que a redução aumenta. Compare a variação a 6.500 Hz nos dois resultados.",
      "explanation": "O agudo longo chega perto do limite de redução. O curto termina antes."
    },
    "sourceRevision": "48c8a2c9eacc1dea50b8442016c2f143c365df30f10214689a7f31093b5be368"
  },
  {
    "id": "audio-dynamics-intro",
    "title": "O volume incomoda na troca de faixa ou no meio da música?",
    "source": "## Reconheça três tipos de variação {#learn}\n\nA faixa anterior estava baixa, mas a seguinte parece alta demais assim que começa. Para reduzir a diferença entre músicas, use a correção de volume por faixa, que mede cada música inteira para calcular um único ajuste.\n\nSe uma mesma faixa tem trechos baixos e altos, experimente o nivelador em tempo real. Para limitar um pico breve a um máximo, use o limitador. Escolha o efeito de acordo com o momento em que o volume aumenta.\n\nUm compressor faz o nível subir menos depois de passar de um limiar. Num exemplo simples com proporção de 4 para 1, uma entrada 4 dB acima do limiar vira uma saída só 1 dB acima. Ao ligar o limitador, o jogo usa um compressor do Web Audio junto com sua própria proteção contra picos. O nivelador ajusta o volume durante a reprodução, separadamente. Você pode ativar os dois recursos conforme a necessidade.\n\n## Observe como a intensidade muda {#try}\n\nO exercício mede os picos sem som. Selecione cada caso e compare os dois valores exibidos. Veja a diferença entre dois trechos, entre as duas partes do mesmo sinal e antes e depois de processar um pico breve.\n\n[Distinguir três tipos de variação de volume](lesson:audio-dynamics-intro)  \n[Onde abrir os ajustes de som](article:music#effects)",
    "search": [
      "correção de volume",
      "nivelador",
      "limitador",
      "troca de faixa",
      "pico",
      "dinâmica",
      "compressor",
      "compressão",
      "limiar",
      "taxa de compressão"
    ],
    "practice": {
      "cases": [
        "Diferença entre faixas",
        "Primeira e segunda partes da faixa",
        "Pico breve"
      ],
      "fields": [
        "Pico de referência",
        "Pico de comparação"
      ]
    },
    "sourceRevision": "3543cc09ff51374958d35dd841f63f7200d553952c2bcabe962a5ed49e44bd99"
  },
  {
    "id": "audio-dynamics-use",
    "title": "Ajuste fixo por faixa ou ganho que muda durante a música",
    "source": "## Compare a primeira e a segunda parte {#try}\n\nAs duas medições usam a mesma senoide de três segundos a 1 kHz. No meio do sinal, a amplitude sobe de 0,025 para 0,10. Selecione a correção fixa por faixa e o nivelador em tempo real, um de cada vez, e compare os ganhos exibidos para a primeira e a segunda parte.\n\n[Comparar como os dois ganhos mudam](lesson:audio-dynamics-use)\n\n## Quando cada efeito calcula o ganho? {#learn}\n\nA correção por faixa calcula o ganho com base na sonoridade da faixa inteira. Com a mesma análise e as mesmas opções, o ajuste é constante durante a faixa. Faixas em silêncio ou que não podem ser analisadas ficam sem a amplificação baseada na análise.\n\nO nivelador em tempo real muda o ganho conforme o sinal durante a reprodução. Abaixo do limiar do gate, o ajuste-alvo tende a 0 dB. Acompanhe o ganho na primeira e na segunda parte do exemplo. Numa música com início propositalmente suave, pode fazer sentido escolher um ajuste que mude menos o ganho.",
    "search": [
      "ganho fixo",
      "LUFS integrado",
      "normalização de volume",
      "nivelador",
      "gate",
      "silêncio"
    ],
    "practice": {
      "cases": [
        "Correção fixa por faixa",
        "Nivelador em tempo real"
      ],
      "fields": [
        "Ganho na primeira parte (dB)",
        "Ganho na segunda parte (dB)"
      ],
      "question": "Qual efeito aplica a mesma correção nas duas partes do mesmo áudio?",
      "choices": [
        "Correção de volume por faixa",
        "Nivelador em tempo real",
        "Os dois sempre"
      ],
      "correct": 0,
      "hint": "Um usa a análise da faixa. O outro acompanha o sinal durante a reprodução.",
      "explanation": "Com a mesma análise e configuração, a correção fixa mantém o ganho. O nivelador acompanha o sinal."
    },
    "sourceRevision": "384757afca690b7d952c75926daaaa96748ed03751d5e7a418a8d9ea95a83c72"
  },
  {
    "id": "audio-dynamics-analysis",
    "title": "Pode haver um pico entre as amostras",
    "source": "## Veja as amostras de uma senoide de 12 kHz {#learn}\n\nMedir 12 kHz com taxa de 48 kHz dá 4 pontos por período. Com deslocamento inicial de fase de π/4, o valor absoluto de cada ponto é 1/√2 da amplitude original. Para amplitude 0,08, a onda contínua ideal tem pico de cerca de −21,94 dB em relação à referência 1. A maior amostra dá cerca de −24,95 dBFS. O topo da onda fica entre duas amostras.\n\nEstimamos o pico verdadeiro aproximando a onda contínua. Na análise do jogo para este sinal sintético, o resultado foi cerca de −21,94 dBTP. No limitador final, verificamos o limite nas amostras reais de saída. Essas duas medidas de pico correspondem a procedimentos diferentes.\n\n## Compare dois picos sem áudio {#try}\n\nPara a mesma senoide de 12 kHz, compare o pico da amostra (dBFS) com o pico verdadeiro estimado por interpolação (dBTP).\n\n[Comparar o pico da amostra e o pico verdadeiro estimado](lesson:audio-dynamics-analysis)\n\nVeja como calcular a correção por faixa com um exemplo. Se a meta é −18 LUFS e a faixa está em −24 LUFS, +6 dB atingiriam a meta. Com pico estimado em −4 dBTP e teto em −1 dBTP, só dá para amplificar +3 dB. Compare também com a amplificação máxima de +12 dB e use o menor dos três valores, +3 dB.\n\nNa reprodução, depois da correção por faixa vêm EQ, de-esser, nivelador e limitador. Para conhecer o efeito dessas etapas e do volume do dispositivo, faça medições em cada ponto. Os padrões de sonoridade para transmissão também definem unidades e métodos de medição. A análise do jogo é para áudio mono e estéreo, e a meta padrão da correção é −18 LUFS.",
    "search": [
      "pico verdadeiro",
      "dBTP",
      "dBFS",
      "limitador",
      "ataque",
      "sonoridade",
      "interpolação"
    ],
    "practice": {
      "cases": [
        "Pico da amostra (dBFS)",
        "Pico estimado por interpolação (dBTP)"
      ],
      "fields": [
        "Pico (dB)"
      ],
      "question": "Na senoide de 12 kHz, qual pico fica mais perto da referência 1?",
      "choices": [
        "Pico da amostra",
        "Pico estimado por interpolação",
        "Os dois igualmente"
      ],
      "correct": 1,
      "hint": "Com o deslocamento de fase, veja se algum ponto coincide com o topo da onda contínua.",
      "explanation": "O topo fica entre as amostras. O pico estimado por interpolação é de cerca de −21,94 dBTP."
    },
    "sourceRevision": "a1dadeab5415fb9af8f30d956c60728afb3fa6c09ee3257d7e63129c82152fb6"
  },
  {
    "id": "audio-playback-intro",
    "title": "Da escolha da faixa até a hora de parar",
    "source": "## Teste os controles com duas faixas de prática {#try}\n\nEscolha a faixa A ou B. O exercício usa uma faixa sintética para verificar, automaticamente, o início, a pausa, a retomada e a parada da reprodução. Veja o nome da faixa e o resultado de cada verificação.\n\nVocê também pode tocar e parar uma amostra curta da faixa escolhida. Abaixe o volume do dispositivo antes de tocar a amostra e pare se o som incomodar.\n\n[Escolher uma faixa e testar os comandos](lesson:audio-playback-intro)\n\n## Abra o Reprodutor de música durante a aventura {#learn}\n\nDurante a aventura, abra o Reprodutor de música pela aba Música do menu de pausa. Para escolher o que ouvir, adicione arquivos à biblioteca ou vincule uma pasta se o dispositivo permitir. Na mesma aba você pode voltar à música padrão. A prática funciona sem adicionar arquivos ou pastas do dispositivo.\n\n[Biblioteca e comandos de reprodução](article:music#player)",
    "search": [
      "reprodutor de música",
      "selecionar faixa",
      "reproduzir",
      "pausar",
      "retomar",
      "parar",
      "trilha padrão"
    ],
    "practice": {
      "cases": [
        "Faixa A",
        "Faixa B"
      ],
      "fields": [
        "Faixa em reprodução",
        "Reproduziu",
        "Pausou",
        "Retomou",
        "Parou"
      ]
    },
    "sourceRevision": "83b19ae20bfb1d74d424bef7e130eda1170b0270dfa4fd8e08009eb0c1b8bc55"
  },
  {
    "id": "audio-playback-use",
    "title": "Quero repetir a música só neste andar",
    "source": "## Quando a música acaba e quando o andar muda {#learn}\n\nÀs vezes, é legal ouvir outra música só quando você pisa no próximo andar. No Reprodutor de música, a opção Avançar faixa define o que dispara a troca.\n\n- Fim da faixa troca de música quando a atual termina e mantém a música ao mudar de andar.\n- Fim da faixa ou mudança de andar troca em qualquer um dos dois momentos.\n- Só na mudança de andar repete a mesma música enquanto você fica no mesmo andar.\n\nA ordem normal ou aleatória indica qual faixa vem em seguida. Você pode escolher separadamente quando trocar e como ordenar as músicas.\n\n## Compare os dois gatilhos de troca {#try}\n\nSelecione cada condição e veja qual faixa o exercício aponta logo depois do fim da faixa e logo depois da confirmação da mudança de andar. A comparação é silenciosa. Procure a condição que mantém a faixa A no andar atual e muda para a faixa B no próximo.\n\n[Comparar as opções de avançar faixa](lesson:audio-playback-use)",
    "search": [
      "avançar faixa",
      "só na mudança de andar",
      "fim da faixa",
      "aleatório",
      "ordem das faixas",
      "repetição"
    ],
    "practice": {
      "cases": [
        "Fim da faixa",
        "Fim da faixa ou mudança de andar",
        "Só na mudança de andar"
      ],
      "fields": [
        "Logo após o fim da faixa",
        "Logo após confirmar a mudança de andar"
      ],
      "question": "Qual opção repete a música no mesmo andar e troca quando você muda de andar?",
      "choices": [
        "Fim da faixa",
        "Fim da faixa ou mudança de andar",
        "Só na mudança de andar"
      ],
      "correct": 2,
      "hint": "Observe separadamente o fim da música e a mudança de andar.",
      "explanation": "Com Só na mudança de andar, a faixa se repete no mesmo andar e muda no próximo."
    },
    "sourceRevision": "453145854ca62115f7e96c05d11f8f22dae768be889d720fdd5bde1d72976bea"
  },
  {
    "id": "audio-playback-analysis",
    "title": "Se eu desistir da escada, o que acontece com a próxima música?",
    "source": "## Separe a faixa reservada da faixa tocada {#learn}\n\nAo trocar música junto com o andar, o jogo pode preparar uma faixa com antecedência. Se você cancelar a saída, o andar continua o mesmo e a reserva não gasta uma posição da sequência. Enquanto a próxima faixa está reservada, o fim da atual não dispara outra seleção. Ao concluir a mudança, a reservada toca.\n\nSe a música sumir, confira a permissão da pasta vinculada e se o arquivo de origem mudou de lugar. Importar o JSON da aventura em outro dispositivo deixa a biblioteca de música no aparelho de origem. Guarde os arquivos e use a forma adequada de adicioná-los no destino. [Salvamento e transferência da aventura](article:settings#saves)\n\n## Teste o cancelamento e a confirmação {#try}\n\nO exercício usa a condição Só na mudança de andar. Selecione Cancelar a mudança de andar e Confirmar a mudança de andar, um de cada vez, para comparar sem som o que acontece quando o próximo andar é proposto durante a faixa A. Confira a faixa prevista, a faixa em reprodução e quantas faixas foram acrescentadas ao histórico. As permissões dos seus arquivos são preservadas.\n\n[Investigar quando a próxima música é escolhida](lesson:audio-playback-analysis)",
    "search": [
      "avançar faixa",
      "faixa reservada",
      "cancelar",
      "confirmar mudança de andar",
      "arquivo de áudio",
      "offline",
      "transferência",
      "permissões"
    ],
    "practice": {
      "cases": [
        "Cancelar a mudança de andar",
        "Confirmar a mudança de andar"
      ],
      "fields": [
        "Faixa reservada",
        "Faixa em reprodução",
        "Faixas acrescentadas ao histórico"
      ],
      "question": "Em Só na mudança de andar, qual faixa fica se você cancelar a passagem durante a faixa A?",
      "choices": [
        "Faixa A",
        "Faixa B que estava reservada",
        "Nenhuma das duas toca"
      ],
      "correct": 0,
      "hint": "A reserva é a próxima opção. Confira se a mudança de andar foi confirmada.",
      "explanation": "Ao cancelar, a faixa B reservada fica sem tocar como próxima faixa e a faixa A continua no andar atual."
    },
    "sourceRevision": "d18162280b530801de6ed1fb1b0200696526d229c0a3b8a40903ea5d141e342d"
  },
  {
    "id": "image-collision-intro",
    "title": "Atravesse a ponte do desenho",
    "source": "## A mesma imagem, dois caminhos {#try}\n\nOs dois casos usam a mesma imagem da ponte. Selecione a passagem aberta e a bloqueada para conferir se dá para chegar à escada a partir do início. O mapa mostra os quadrados transitáveis e quais podem ser alcançados.\n\n[Comparar os mapas da ponte](lesson:image-collision-intro)\n\n## A imagem e o caminho são independentes {#learn}\nCom uma imagem fixa, você pode usar seu próprio desenho como terreno. Se quiser que o corrimão da ponte ou as folhas de uma árvore apareçam na frente de outros objetos, use o primeiro plano. A configuração de passagem decide em quais células o personagem pode entrar. É o que chamamos de colisão.\nPara mudar o caminho no seu projeto, use a ferramenta de passagem em Ferramentas, no Popit. Depois, teste o projeto e tente atravessar a ponte. [Projetos que usam imagens](article:workshop#projects)",
    "search": [
      "imagem fixa",
      "primeiro plano",
      "passagem",
      "imagem",
      "ponte",
      "colisão"
    ],
    "practice": {
      "cases": [
        "A célula da ponte permite a passagem",
        "A célula da ponte bloqueia a passagem"
      ],
      "fields": [
        "Células acessíveis",
        "Mínimo de movimentos até a escada",
        "Mapa de passagem (■ parede, · piso alcançável, × piso inacessível, S início, G escada)"
      ],
      "question": "O desenho da ponte é o mesmo nos dois casos. O que mudou a possibilidade de chegar ao outro lado?",
      "choices": [
        "A cor do desenho",
        "A configuração de passagem",
        "A posição do primeiro plano"
      ],
      "correct": 1,
      "hint": "O desenho da ponte é o mesmo. Compare as configurações do piso.",
      "explanation": "Mesmo com o mesmo desenho, mudar as células que permitem a passagem pode deixar a escada dentro ou fora do alcance."
    },
    "sourceRevision": "112b32d9b600c58f4338af69fcb551ae7c7036e8ec1d89f49b4923c428afebb9"
  },
  {
    "id": "image-collision-use",
    "title": "Divida a imagem em células de 8 pixels",
    "source": "## Sobreponha a grade à imagem {#learn}\nUma imagem de 64 pixels de largura por 56 de altura, dividida em células de 8 pixels, fica com 8 colunas e 7 linhas. Com células de 7 pixels, são 10 colunas e 8 linhas. Na última coluna, só 1 pixel da imagem ocupa cada célula na horizontal. Ao importar a configuração de passagem de outro arquivo, use a largura e a altura da grade determinadas pelas dimensões da imagem.\n \n## Abra uma passagem na parede {#try}\n\nA imagem do exemplo tem 8 colunas por 7 linhas. O canto superior esquerdo é (0,0). As colunas avançam para a direita e as linhas para baixo. O início fica em (2,3) e a escada em (6,3). Compare a coluna x=4 fechada com a mesma coluna aberta na linha y=2. Com movimentos nas quatro direções, a abertura permite alcançar a escada em pelo menos 6 movimentos.\n\n[Conectar os caminhos da grade](lesson:image-collision-use)",
    "search": [
      "imagem fixa",
      "pixel",
      "grade de passagem",
      "8 pixels",
      "escada",
      "coordenadas"
    ],
    "practice": {
      "cases": [
        "Grade sem parede",
        "Coluna central fechada",
        "Abertura de uma célula na linha 2"
      ],
      "fields": [
        "Células acessíveis",
        "Mínimo de movimentos até a escada",
        "Mapa de passagem (■ parede, · piso alcançável, × piso inacessível, S início, G escada)"
      ],
      "question": "Com uma abertura na linha 2, quantos movimentos são necessários para ir da partida até a escada pelo trajeto mais curto?",
      "choices": [
        "4 movimentos",
        "6 movimentos",
        "Não dá para chegar"
      ],
      "correct": 1,
      "hint": "Para cruzar a coluna bloqueada, suba da linha da escada para a linha 2.",
      "explanation": "Saia para o lado, atravesse a abertura na linha 2 e volte à linha da escada. O trajeto mais curto, com movimentos nos quatro sentidos, tem 6 movimentos."
    },
    "sourceRevision": "a51e339750eb4ad66ade1ccd4782348d1cad36d15f3f664ef830dc17958fd953"
  },
  {
    "id": "image-collision-analysis",
    "title": "Que cor permite a passagem?",
    "source": "## Transforme um PNG de colisão em zeros e uns {#learn}\nAo importar um PNG de colisão, o jogo combina R, G e B com a fórmula (299R＋587G＋114B)÷1000. Pela configuração padrão, se esse valor e a opacidade α forem ambos de pelo menos 128, o jogo grava 0, que permite a passagem. Nos demais casos, grava 1, que bloqueia. Essa regra vale para a importação. Já o PNG de regiões, especificado à parte, usa tons de cinza com α255 e interpreta o valor de cada célula como o ID da região.\n\n## Descubra quando o branco bloqueia a passagem {#try}\nObserve a máscara de 3×3. No centro da linha superior há branco com α127 e, no centro da inferior, branco com α128. Preveja qual vai liberar a passagem e compare com os valores após a importação. No centro da linha superior dá 1. No centro da inferior, 0.\nRLE é o nome de uma técnica que registra por quantas células seguidas um valor se repete. Se os nove valores voltarem iguais na leitura, só mudou a forma de registrá-los. Ao editar a máscara de colisão, confira também as bordas e as entradas.\n[Inspecionar a máscara de colisão](lesson:image-collision-analysis)",
    "search": [
      "PNG de colisão",
      "RGBA",
      "luminosidade",
      "limiar",
      "RLE",
      "ID de região",
      "alfa"
    ],
    "practice": {
      "cases": [
        "Branco com α127",
        "Branco com α128"
      ],
      "fields": [
        "Valor na máscara de colisão"
      ],
      "question": "Qual dos brancos permite a passagem depois da importação?",
      "choices": [
        "Branco com α127",
        "Branco com α128",
        "Os dois brancos"
      ],
      "correct": 1,
      "hint": "O RGB do branco é igual nos dois casos. A opacidade mínima é 128, inclusive.",
      "explanation": "O valor calculado a partir do RGB e a opacidade precisam ser de pelo menos 128 para dar 0 e liberar a passagem. Branco com α127 dá 1 e bloqueia."
    },
    "sourceRevision": "cc5c20d3ff9c3d06e9466bc9cbd2d3157bdfff737b59870b251de04954a1929e"
  },
  {
    "id": "visual-materials-intro",
    "title": "Veja o que aparece por baixo do laranja",
    "source": "## Coloque um desenho atrás do laranja {#try}\n\nSelecione as duas amostras de laranja e compare o quanto aparece do desenho de fundo. Os seis primeiros dígitos do código são iguais. O que muda no fim do código e no valor da opacidade?\n\n[Testar cor e opacidade](lesson:visual-materials-intro)\n\n## Uma cor em três valores {#learn}\n#FF8000 tem FF de vermelho, 80 de verde e 00 de azul. Em decimal, são 255, 128 e 0. A combinação dos três canais é o RGB. Um código de cor que escreve esses valores em base 16 é chamado de HEX. Em #FF800080, o último 80 representa a opacidade. Com 255, a cor é opaca. Com 0, fica totalmente transparente.\nVocê pode pintar o chão e partes dos objetos com o Popit. Para mudar a aparência da cena inteira, ajuste o fundo ou a iluminação. [Ferramentas do Popit](article:workshop#edit)",
    "search": [
      "cor",
      "RGB",
      "HEX",
      "transparência",
      "pintura",
      "alfa"
    ],
    "practice": {
      "cases": [
        "Laranja com α255",
        "Laranja com α128"
      ],
      "fields": [
        "HEX",
        "Opacidade α"
      ],
      "question": "Qual componente mudou ao deixar a amostra mais transparente?",
      "choices": [
        "Vermelho",
        "Azul",
        "Opacidade"
      ],
      "correct": 2,
      "hint": "Compare os primeiros 6 dígitos do código de cor e, separadamente, os 2 acrescentados no final.",
      "explanation": "O RGB continua 255, 128, 0 nas duas amostras. Só a opacidade passa de 255 para 128."
    },
    "sourceRevision": "291b93e1d172d64316a6b6319feeeb61d6d6a9f62001cfb120e587e9f89f4419"
  },
  {
    "id": "visual-materials-use",
    "title": "Mude a cor sem mexer no valor de brilho",
    "source": "## Em qual controle você mexeria? {#learn}\nPara deixar a cor mais azulada, qual canal do RGB você mudaria? Se bater a dúvida, experimente o H de HSV, que representa o matiz. O H indica a família da cor, o S é a saturação e o V é o maior dos três componentes do RGB quando eles são colocados na escala de 0 a 1.\n\n## Do laranja ao azul {#try}\n\nSelecione as amostras laranja e azul para ver o que acontece quando H vai de cerca de 30° a 210°, com S e V fixos em 1. O código passa de #FF8000 para #0080FF. Com o mesmo V, as duas cores podem parecer mais claras ou mais escuras. Ao colorir uma seta de orientação, veja se a forma e a direção ainda indicam o caminho.\n\n[Mudar só o matiz](lesson:visual-materials-use)\n[Ajustar a visibilidade na tela](article:settings#options)",
    "search": [
      "HSV",
      "matiz",
      "saturação",
      "valor",
      "exibição",
      "materiais",
      "visibilidade"
    ],
    "practice": {
      "cases": [
        "Laranja, H de cerca de 30 graus",
        "Azul, H de 210 graus"
      ],
      "fields": [
        "HEX",
        "Matiz H",
        "Saturação S",
        "Valor V"
      ],
      "question": "Qual componente muda entre os dois exemplos quando a saturação e o valor de brilho ficam iguais?",
      "choices": [
        "H (matiz)",
        "S (saturação)",
        "V (valor)"
      ],
      "correct": 0,
      "hint": "S e V continuam em 1 nas duas amostras.",
      "explanation": "Mantendo S e V em 1 e mudando H para 210 graus, o RGB fica (0,128,255)."
    },
    "sourceRevision": "5297796e6f85df8e3cf6adacf0679198fdcc67ce4362e06aef138920ca09214c"
  },
  {
    "id": "visual-materials-analysis",
    "title": "Quando o desenho emenda pelo canto?",
    "source": "## Registre a direção com bits {#learn}\nO desenho se emenda quando as peças vizinhas fazem parte do mesmo grupo de conexão. Norte vale 1, nordeste vale 2 e leste vale 4. Some os valores das direções em que houver vizinhos do mesmo grupo. O canto nordeste só pode ficar quando houver vizinhos ao norte e ao leste. Aplicando a regra aos quatro cantos, as 256 combinações das 8 direções ficam reduzidas a 47.\nAs cores também passam por conversões para poderem ser exibidas. No cinza #808080, os três componentes do RGB são 128, S é 0 e V é 128÷255. Durante a edição da cor, o controle pode guardar o H anterior. Ao voltar para RGB de 8 bits, o jogo arredonda os componentes para o inteiro mais próximo.\n\n## Confira a peça a nordeste {#try}\nSe houver só uma peça a nordeste, o valor depois de eliminar o canto é 0. Acrescente norte e leste e fica 1＋2＋4, ou 7. Compare essa regra de 8 direções para conectar peças com as [quatro direções de movimento do labirinto](article:maze-analysis#learn).\n[Conectar o canto das peças](lesson:visual-materials-analysis)",
    "search": [
      "blocos conectáveis",
      "8 vizinhos",
      "Blob47",
      "bits",
      "matiz",
      "cor acromática",
      "colisão"
    ],
    "practice": {
      "cases": [
        "Só nordeste",
        "Norte e nordeste",
        "Norte, nordeste e leste"
      ],
      "fields": [
        "Valor que representa os vizinhos",
        "Valor após o ajuste de cantos"
      ],
      "question": "Em que arranjo o canto nordeste continua conectado?",
      "choices": [
        "Só nordeste",
        "Norte e nordeste",
        "Norte, nordeste e leste"
      ],
      "correct": 2,
      "hint": "O nordeste precisa tanto do norte quanto do leste.",
      "explanation": "Só nordeste dá 2, que vira 0. Norte e nordeste dão 3, que vira 1. Com norte, nordeste e leste, o valor 7 permanece."
    },
    "sourceRevision": "ce506920e04c27ed336fa8c9c2d9a72c01654a771d0e9d3addd93214c39b5cee"
  },
  {
    "id": "generation-compute-intro",
    "title": "Um terreno diferente com a mesma semente",
    "source": "## Troque o método de geração {#try}\nUse a mesma semente 27 do labirinto, mas desta vez gere salas e corredores. Mantenha o tamanho de 15×15 células. Coloque os mapas lado a lado e procure um corredor estreito e uma sala mais espaçosa.\n[Comparar terrenos com a mesma semente](lesson:generation-compute-intro)\n\n## Anote o método e a semente {#learn}\nA semente é o ponto de partida da sequência de números usada para criar o terreno. Um método posiciona salas e as liga por corredores. Outro escava caminhos em uma grade cheia de paredes. Se quiser voltar a um terreno de que gostou, anote a semente, o método e o tamanho.\n[Condições para recriar o mesmo labirinto](article:maze-intro#learn) · [Geração avançada no Jogo livre](article:free-play#generation)",
    "search": [
      "geração de terreno",
      "semente",
      "salas",
      "caverna",
      "planície",
      "labirinto"
    ],
    "practice": {
      "cases": [
        "Labirinto, semente 27",
        "Salas, semente 27"
      ],
      "fields": [
        "Total de células de piso",
        "Células acessíveis",
        "Mapa do terreno (■ parede, · piso alcançável, × piso inacessível, S início)"
      ],
      "question": "Ao mudar o método de geração e manter a semente 27, como ficaram os dois terrenos?",
      "choices": [
        "Com a mesma forma",
        "Com formas diferentes",
        "As salas não foram criadas"
      ],
      "correct": 1,
      "hint": "Com as mesmas dimensões, escavar caminhos e posicionar salas são procedimentos que dão outra forma ao piso.",
      "explanation": "Na grade de 15×15, o labirinto tem 97 células de piso e o terreno de salas tem 70. A posição do piso também muda."
    },
    "sourceRevision": "218a8aadfd4b8f628abab7e3cc51cd19ebd607dbf4574bcd3dc898795aaa32bf"
  },
  {
    "id": "generation-compute-use",
    "title": "Escolha o terreno pelo espaço para explorar",
    "source": "## Compare os terrenos da semente 27 {#learn}\nNa grade de 15×15, você alcança 70 células de piso desde perto do centro no terreno de salas, 38 na caverna e 158 na planície. Como no mapa de salas o centro caiu em uma parede, a medição começou na passagem mais próxima do centro. Com a semente 28, são 30, 88 e 162 células, respectivamente. A semente muda a área acessível mesmo quando o método é o mesmo.\n\n## Escolha a paisagem que quer explorar {#try}\n\nComece com salas, caverna e planície na semente 27. Procure trechos largos e curvas apertadas nos mapas. Depois mantenha o tipo de terreno e selecione a semente 28 para ver como muda o número de quadrados de piso alcançáveis. Na caverna, por exemplo, o número sobe de 38 para 88.\n\n[Comparar terrenos com duas sementes](lesson:generation-compute-use)\n[Escolha do mundo e carga do jogo](article:generated-worlds#select)",
    "search": [
      "tipos de geração",
      "área acessível",
      "visibilidade",
      "caverna",
      "planície",
      "comparação"
    ],
    "practice": {
      "cases": [
        "Salas, semente 27",
        "Caverna, semente 27",
        "Planície, semente 27",
        "Salas, semente 28",
        "Caverna, semente 28",
        "Planície, semente 28"
      ],
      "fields": [
        "Total de células de piso",
        "Células acessíveis",
        "Mapa do terreno (■ parede, · piso alcançável, × piso inacessível, S início)"
      ],
      "question": "Com a semente 27, em qual terreno dá para alcançar mais quadrados de piso a partir do início?",
      "choices": [
        "Salas",
        "Caverna",
        "Planície"
      ],
      "correct": 2,
      "hint": "Procure as duas colunas, a de piso total e a de piso que você alcança. Aqui interessa a segunda.",
      "explanation": "As salas deram 70 células, a caverna deu 38 e a planície deu 158. São os resultados da semente 27 na grade de 15×15."
    },
    "sourceRevision": "06fc37e0ebb46d0ca4126def337a24cc19b1591b1b899921a172724c99f4a09c"
  },
  {
    "id": "generation-compute-analysis",
    "title": "Há 158 células de piso, mas falta chegar a uma",
    "source": "## Conte o piso todo e o piso acessível {#try}\n\nA planície de 15 × 15 com a semente 4 tem 158 quadrados de piso. Partindo do centro e andando apenas nas quatro direções, dá para alcançar 157. Compare os mapas das sementes 27 e 4 e procure o único quadrado de piso marcado com × no segundo mapa.\n\n[Contar a mesma grade de duas formas](lesson:generation-compute-analysis)\n\n## Compare métodos diferentes com a mesma entrada {#learn}\nO labirinto avança para onde pode escavar. Quando esgota as opções, volta à última bifurcação. Esse procedimento é uma busca em profundidade. Na caverna, toda a grade é atualizada de uma vez. Em cada posição, a regra conta as paredes no bloco de 3×3 que inclui a célula central. Após 5 atualizações, o jogo verifica como o piso ficou conectado. O trabalho de uma rodada de atualização das vizinhanças cresce na proporção da área da grade.\nUm método pseudoaleatório produz uma sequência determinada pela semente. Para reproduzir resultados, registre o método e a versão, o tamanho, as entradas e a configuração dos mods. Nos terrenos fixos e em outros métodos, confira as condições em que cada mundo usa a semente. [Definir uma semente no MME](article:generated-worlds#seed)",
    "search": [
      "alcançabilidade",
      "busca em profundidade",
      "números pseudoaleatórios",
      "versão da geração",
      "regra local",
      "complexidade"
    ],
    "practice": {
      "cases": [
        "Planície, semente 27",
        "Planície, semente 4"
      ],
      "fields": [
        "Total de células de piso",
        "Células acessíveis",
        "Mapa do terreno (■ parede, · piso alcançável, × piso inacessível, S início)"
      ],
      "question": "Com a semente 4, a quantas células de piso você não consegue chegar a partir da partida?",
      "choices": [
        "0 células",
        "1 célula",
        "4 células"
      ],
      "correct": 1,
      "hint": "Subtraia o número de células que você consegue alcançar do total de células de piso.",
      "explanation": "Das 158 células de piso, 157 são acessíveis a partir da partida. A única célula que sobra não tem um caminho que a ligue às demais."
    },
    "sourceRevision": "581d0b7320f13d51c591b6941ed197df4025c74632c9fa7bf16e39ac8a0c3d86"
  },
  {
    "id": "dependency-graph-intro",
    "title": "O que um pacote pega emprestado?",
    "source": "## Separe primeiro os pacotes necessários {#learn}\nAlguns pacotes de terreno usam paredes ou pisos de outro pacote. Quando um pacote precisa de outro para funcionar, existe uma dependência obrigatória. Procure a lista de mods necessários nas instruções do pacote e confira se os que você já tem estão ativados. Desativar mantém os arquivos. Remover também apaga os arquivos.\n \n## Combine os dois pacotes de exemplo {#try}\nNo exercício, o Addon 1.0.0 depende do Base. Compare selecionar só o Addon e selecionar também o Base 1.0.0. Quando aparecer a ordem de carregamento, veja qual pacote ficou na frente.\n[Reunir os pacotes necessários](lesson:dependency-graph-intro)\n[Gerenciar mods no jogo](article:mods#dependencies)",
    "search": [
      "mod",
      "dependência",
      "pacote de recursos",
      "ativar",
      "desativar",
      "exemplo"
    ],
    "practice": {
      "cases": [
        "Só Addon 1.0.0",
        "Addon e Base 1.0.0"
      ],
      "fields": [
        "Resultado da verificação",
        "Ordem de carregamento"
      ],
      "question": "Ao usar os dois pacotes, qual carrega primeiro?",
      "choices": [
        "Addon",
        "Base"
      ],
      "correct": 1,
      "hint": "Confira o nome do pacote de que o Addon depende.",
      "explanation": "A dependência obrigatória do Addon é o Base. A combinação passa na verificação quando o Base pode carregar primeiro."
    },
    "sourceRevision": "e20b9b93c1400b31982f525e584dc596b65bcbce45e5270345cc7b1df4a4c752"
  },
  {
    "id": "dependency-graph-use",
    "title": "Uma versão mais nova pode ser incompatível",
    "source": "## Confira Base 1.0.0 e Base 2.0.0 {#try}\nO exercício inclui as versões 1.0.0 e 2.0.0 do Base. O Addon 1.0.0 aceita uma versão estável do Base a partir da 1.0.0 e abaixo da 2.0.0. Alterne entre as duas para descobrir qual passa na verificação. Anote a combinação que funcionou para poder voltar a ela depois.\n[Testar qual versão é compatível](lesson:dependency-graph-use)\n\n## O que olhar antes de mudar a configuração {#learn}\nSe pretende retomar uma aventura, confira primeiro de quais mods o arquivo salvo depende. Voltar ao jogo sem mods desativa os mods adicionais. Se agendar a mudança para a próxima inicialização, o jogo tenta aplicá-la uma única vez.\nPara editar um projeto em outro aparelho, leve o arquivo do projeto. Para jogar no mesmo terreno como destino de uma expedição, use um mod para o jogo principal. [Mods e dados salvos](article:mods#saves) · [Exportar um projeto](article:workshop#projects)",
    "search": [
      "compatibilidade",
      "versão",
      "mods obrigatórios",
      "atualização",
      "jogo sem mods",
      "arquivo de projeto"
    ],
    "practice": {
      "cases": [
        "Addon e Base 1.0.0",
        "Addon e Base 2.0.0"
      ],
      "fields": [
        "Resultado da verificação",
        "Ordem de carregamento"
      ],
      "question": "Qual versão do Base pode ser combinada com o Addon 1.0.0?",
      "choices": [
        "1.0.0",
        "2.0.0",
        "As duas"
      ],
      "correct": 0,
      "hint": "A versão do Base precisa ser 1.0.0 ou superior, mas abaixo de 2.0.0.",
      "explanation": "Base 2.0.0 já está fora da faixa. Base 1.0.0 pode ser usado com o Addon."
    },
    "sourceRevision": "6e51c535cfc2dc6810bfca8b96afe183fabc7b5e9800680de071ef462f04c186"
  },
  {
    "id": "dependency-graph-analysis",
    "title": "Quando a ordem de carregamento emperra",
    "source": "## Represente cada pacote por um vértice {#learn}\nEscreva o nome de cada pacote e desenhe setas dos pacotes para aqueles de que precisam. Esse é o grafo de dependências. Siga as setas e comece a lista pelos pacotes que não dependem de nenhum outro. Assim, cada dependência será carregada antes de quem a usa. Se A precisa de B e B precisa de A, as setas formam um ciclo e nenhum dos dois pode vir primeiro. O jogo rejeita esse ciclo na verificação.\nA faixa «^1.0.0» admite versões estáveis a partir de 1.0.0 e abaixo de 2.0.0. Se faltar uma dependência opcional, o jogo pode usar outro tipo de geração ou omitir alguns recursos, conforme a definição do pacote.\n\n## Diferencie um ciclo de uma dependência opcional ausente {#try}\nVerifique o exemplo em que A e B dependem um do outro. Em seguida, examine o exemplo em que falta um pacote opcional. Nesse segundo caso, a definição troca a geração da floresta pela caverna que vem com o jogo e deixa de fora o som da chuva. Em ambos os casos é preciso consultar o motivo mostrado para saber como prosseguir.\n[Conferir a ordem e as alternativas](lesson:dependency-graph-analysis)",
    "search": [
      "grafo de dependências",
      "ciclo",
      "substituição",
      "alternativa",
      "ordem de carregamento",
      "SemVer"
    ],
    "practice": {
      "cases": [
        "A e B dependem um do outro",
        "Falta um pacote opcional"
      ],
      "fields": [
        "Resultado da verificação",
        "Método alternativo de geração",
        "Recurso omitido"
      ],
      "question": "Em qual exemplo é impossível ordenar os pacotes para o carregamento, mesmo que os dois estejam presentes?",
      "choices": [
        "A e B dependem um do outro",
        "Falta um pacote opcional"
      ],
      "correct": 0,
      "hint": "Siga as setas saindo dos dois pacotes para descobrir qual precisaria vir primeiro.",
      "explanation": "Tanto A quanto B precisam que o outro venha primeiro. Já o exemplo sem o pacote opcional pode gerar uma caverna e deixar de fora o som da chuva."
    },
    "sourceRevision": "2f2279a02d1609264f686f82d1820f0f46f6e548921c9b8090d9affc31d6b45b"
  },
  {
    "id": "game-design-intro",
    "title": "Crie um caminho e vá explorar",
    "source": "## Monte um caminho para experimentar {#try}\n\nCompare um projeto com a passagem aberta e outro com uma parede no meio. Procure no mapa um caminho do ponto inicial à escada. Se o caminho dobrar logo antes da escada, de onde você espera conseguir vê-la?\n\n[Conferir o caminho em um projeto pequeno](lesson:game-design-intro)\n\n## Hora de criar, hora de caminhar {#learn}\nNo Modo Deus, em Meus mundos, abra Ferramentas no Popit e use os pincéis de parede e piso para montar o terreno. Coloque um inimigo com a Bolsa de itens, passe para o Teste em tempo real e dê uma volta. Se você se perder em alguma curva, volte ali para colocar um enfeite ou um ponto de referência.\n[Noções básicas do Popit](article:workshop#edit) · [Praticar a criação de um mundo](lesson:workshop)",
    "search": [
      "Meus mundos",
      "Popit",
      "criação",
      "design",
      "pincel de piso",
      "teste em tempo real"
    ],
    "practice": {
      "cases": [
        "Caminho aberto",
        "Caminho bloqueado por uma parede"
      ],
      "fields": [
        "Acesso à escada",
        "Mínimo de movimentos",
        "Mapa do projeto (■ parede, · piso alcançável, × piso inacessível, S início, G escada, E inimigo)"
      ],
      "question": "Em qual estado você começaria a testar este projeto se o objetivo fosse chegar à escada?",
      "choices": [
        "Caminho aberto",
        "Caminho bloqueado por uma parede"
      ],
      "correct": 0,
      "hint": "Olhe a parede entre a partida e a escada.",
      "explanation": "Com o caminho aberto, você chega da partida à escada em 6 movimentos. Bloquear toda a coluna com uma parede impede a passagem."
    },
    "sourceRevision": "af8ce2eb467d9f659bf9e4681ae8964a3073948ea7fd905a540dee6e29043b69"
  },
  {
    "id": "game-design-use",
    "title": "Até um desvio precisa levar à saída",
    "source": "## Mude o caminho até a mesma escada {#learn}\nO projeto de exemplo tem 9×7 células. A partida é em (1,3), a escada em (7,3) e o inimigo de nível 1 em (5,3). Em linha reta, dê 6 passos para chegar à escada. Fechando o interior da coluna x=4, a escada e a partida ficam em áreas separadas. Com uma abertura de uma célula na linha y=1, o mínimo passa a ser 10 movimentos. A curva também muda o que você enxerga e onde percebe o inimigo. Caminhe pelo trajeto para sentir a diferença.\n\n## Escolha uma curva {#try}\n\nEscolha o caminho reto, a parede fechada e a parede com uma abertura perto do topo. Em cada mapa, acompanhe o caminho do início até a escada. O inimigo continua no mesmo lugar. Se chegar à escada for o objetivo, deixe um caminho que leve até ela, mesmo que tenha um desvio.\n\n[Abrir um caminho pelo desvio](lesson:game-design-use)\n[Usar escadas](article:exploration#stairs)",
    "search": [
      "trajeto",
      "escadas",
      "condição de vitória",
      "corredor",
      "visibilidade",
      "design de fases"
    ],
    "practice": {
      "cases": [
        "Ir em linha reta",
        "Fechar a parede central",
        "Abrir uma célula na linha de cima"
      ],
      "fields": [
        "Acesso à escada",
        "Mínimo de movimentos",
        "Mapa do projeto (■ parede, · piso alcançável, × piso inacessível, S início, G escada, E inimigo)"
      ],
      "question": "Com a abertura na linha de cima, qual é o mínimo de movimentos até a escada?",
      "choices": [
        "6 movimentos",
        "10 movimentos",
        "Não dá para chegar"
      ],
      "correct": 1,
      "hint": "Compare com a linha reta. Quantos passos para cima e para baixo você precisa dar para passar pela abertura e voltar à linha da escada?",
      "explanation": "Some os 6 passos para o lado aos 4 passos de subida e descida para passar pela abertura. São 10 movimentos."
    },
    "sourceRevision": "75213292adcfbb748e69e52661c9ada44878ce5403f37497736861a5cbdd6b15"
  },
  {
    "id": "game-design-analysis",
    "title": "Separe as regras na hora de testar",
    "source": "## Decida o que você quer conferir no teste {#learn}\nSe o objetivo é alcançar a escada, confira o caminho desde a partida. Se for derrotar um chefe, confira onde ele foi colocado. Na eliminação total, o objetivo é derrotar todos os inimigos. Na sobrevivência, é resistir pelo tempo definido. Se mudar a extensão do caminho e a força dos inimigos juntos, fica difícil saber o que alterou a dificuldade. Você pode decidir, antes de testar, que desta vez só o caminho vai mudar.\n\n## Confira o que acontece quando o inimigo some {#try}\n\nA comparação começa com um projeto com um inimigo e usa um estado preparado para representar o inimigo ausente após o combate. Compare quantos inimigos restam ao voltar do Teste em tempo real ao Modo Deus e ao desfazer a mudança no histórico. Abra a prática de criação para testar os controles. Num projeto normal, voltar à edição após o Jogo completo restaura o projeto anterior ao teste.\n\n[Comparar o estado da edição depois que o inimigo some](lesson:game-design-analysis)\n[Testar projetos no jogo](article:workshop#playtest)\n[Experimentar os controles na prática de criação](lesson:workshop)",
    "search": [
      "jogo completo",
      "teste em tempo real",
      "restauração de projetos",
      "design de jogos",
      "condição de vitória",
      "desfazer"
    ],
    "practice": {
      "cases": [
        "Antes do teste",
        "Voltar ao Modo Deus com o estado preparado após o combate",
        "Após restaurar pelo histórico"
      ],
      "fields": [
        "Inimigos no projeto"
      ],
      "question": "Depois que o inimigo some no Teste em tempo real, quantos inimigos ficam no exemplo ao voltar para o Modo Deus?",
      "choices": [
        "0 inimigos",
        "1 inimigo",
        "2 inimigos"
      ],
      "correct": 0,
      "hint": "Para recuperar a disposição original, restaure pelo histórico ou experimente o Jogo completo.",
      "explanation": "As mudanças do Teste em tempo real continuam após voltar ao Modo Deus. Neste exemplo, ficam 0 inimigos. Ao restaurar pelo histórico, volta o inimigo que estava lá."
    },
    "sourceRevision": "1a06c5f32fd6950b89ab19aa0735e218aeea7f8c8d358a1a85fbc1b49133a745"
  }
];
