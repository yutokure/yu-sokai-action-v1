export const brazilianPortugueseGuideArticles = Object.freeze({
  "basic-controls": {
    title: "Controles básicos",
    source: `Aprenda a se mover, atacar e abrir o mapa. [Praticar os controles básicos](lesson:basic)

## Movimento e ataque {#move}
| Entrada | Mover | Correr | Mirar | Atacar | Trocar de arma |
| --- | --- | --- | --- | --- | --- |
| Teclado e mouse | \`WASD\` ou setas | Segure \`Shift\` | Mouse | Segure \`Space\` (barra de espaço), \`J\` ou o botão esquerdo do mouse | \`F\`, \`1\` / \`2\` ou \`Q\` / \`E\` |
| Controle | Analógico esquerdo | Clique no analógico esquerdo | Analógico direito | Botão de ataque indicado na tela | Botão de troca de arma indicado na tela |
| Tela sensível ao toque | Analógico no canto inferior esquerdo | Segure DASH | Automática | Segure Atacar | Toque em Espada ou Pistola |

Em Configurações, abra Controles e selecione Mover até o ponto no modo do cursor. Aponte para o chão e selecione o destino, ou selecione um inimigo para segui-lo. Veja [Armas e evolução](article:combat#combat) para ajustar o ataque e os controles automáticos.

![](image:adventure-overview)

## Pausa e mapa {#map}
Para pausar, pressione \`P\` ou \`Esc\` no computador, toque em Ⅱ na tela ou use o botão de menu do controle. Para abrir o mapa completo, pressione \`M\`, toque em MAP ou use o botão de visualização do controle. Você também pode clicar ou tocar no minimapa.
[Ler sobre exploração e mapas](article:exploration#map)

## Como navegar neste guia {#guide-navigation}
No controle, use cima ou baixo no direcional para escolher um artigo. Mova o analógico direito para cima ou para baixo para rolar o texto. Se houver botões no artigo, pressione direita ou o botão de seleção para passar para eles. Use cima ou baixo para escolher uma ação e confirme para executá-la. Pressione esquerda ou Voltar para retornar ao sumário. No sumário, pressione Voltar para fechar o guia.
No computador, clique no sumário ou nos botões do artigo e role com a roda do mouse. Em telas estreitas, alterne entre Sumário e Ler o artigo. Deslize o dedo no texto para ler mais.`
  },
  "introduction": {
    title: "Primeiros passos",
    source: `Yu Sokai Action é um jogo de ação com visão de cima. Explore masmorras, lute com espada ou arma de fogo e faça seu personagem evoluir. Você também pode criar mundos e povoá-los com inimigos.

## Sua primeira aventura {#first-adventure}
- Para testar os controles, abra Como jogar na tela de título, escolha Tutorial prático e selecione Prática de controles básicos.
- Para entrar direto na aventura, abra Jogar, escolha Desafio e entre na Floresta dos iniciantes no Mundo da natureza (mundo A).
- Para explorar sem combates, abra Jogar, escolha Jogo livre e ative o Modo exploração antes de começar.

Leia [Controles básicos](article:basic-controls#move) e [Armas e evolução](article:combat#combat) para começar a se mover e enfrentar os primeiros inimigos. Consulte os demais artigos conforme precisar.

## Escolha um modo {#modes}
| O que você quer fazer | Modo |
| --- | --- |
| Enfrentar uma masmorra com dificuldade definida | [Desafio](article:challenge#select) |
| Escolher o mundo, a masmorra e a geração do terreno | [Jogo livre](article:free-play#depart) |
| Visitar mundos diferentes à medida que avança de andar | [Mugen Jigen](article:mugen-jigen#visits) |
| Escolher um mundo pelo terreno ou cenário | [MME](article:generated-worlds#select) |
| Combinar uma dimensão e blocos para montar uma masmorra | [BlockDim](article:block-dim#dimensions) |
| Colocar terrenos e inimigos e jogar no mundo que criou | [Meus mundos](article:workshop#edit) |

Se Outras masmorras especiais estiver disponível no menu Jogar, você pode entrar em uma delas por ali. Cada masmorra especial guarda seu próprio progresso.`
  },
  "exploration": {
    title: "Exploração e mapas",
    source: `Abra o minimapa ou o mapa completo se perder o caminho ou quiser encontrar inimigos ou escadas.

## Ler o mapa {#map}
O minimapa no canto superior direito mostra a posição do personagem e o terreno próximo. Para ver uma área maior, pause o jogo e escolha Abrir mapa completo na aba Mapa. No mapa completo, use Detalhes para conferir o ponto selecionado.
Nas Configurações, você pode exibir ou ocultar as rotas até inimigos e escadas. As condições para usar as escadas continuam as mesmas.

## Usar as escadas {#stairs}
Derrote os inimigos ou cumpra o objetivo do andar para liberar o caminho. Vá até as escadas para avançar. No último andar, ao cumprir a condição de vitória, você conclui a aventura. Confira o objetivo na tela e veja se as escadas estão liberadas.
No Jogo livre e no BlockDim, o Modo exploração começa sem inimigos. Desative-o antes de partir se quiser derrotar inimigos e ganhar EXP.
[Voltar aos controles básicos](article:basic-controls#map)`
  },
  "combat": {
    title: "Armas e evolução",
    source: `Escolha a arma de acordo com a distância do inimigo para acertar com mais facilidade.

## Espada e arma de fogo {#combat}
| Arma | Como funciona | Quando usar |
| --- | --- | --- |
| Espada | Corta na sua frente e pode acertar vários inimigos próximos de uma vez. | Quando os inimigos estão perto ou agrupados. |
| Arma de fogo | Atinge um inimigo na direção da mira, mesmo de longe. O dano diminui com a distância. | Quando quiser acertar um inimigo no fim do corredor antes que ele se aproxime. |

Paredes bloqueiam ataques. Quando um chefe der sinal de que vai atacar, saia do alcance e só depois volte à luta.
O Ataque automático acerta inimigos ao alcance da arma atual. A Batalha automática também aproxima o personagem dos inimigos e o leva até a escada depois da luta. Você pode ativar ou desativar os dois recursos na aba Jogo das Configurações.

## Orbes de EXP e de recuperação de HP {#growth}
Inimigos derrotados deixam orbes azuis de EXP, que logo são atraídos até o personagem. Junte EXP para subir de nível e ficar mais forte. Aproxime-se de um orbe verde de recuperação de HP para recuperar vida. Se estiver com pouca vida, observe os inimigos ao redor antes de ir buscar o orbe.

Abra Personagem no menu de pausa para ver nível, HP, EXP, equipamento e total de inimigos derrotados. O Poder de combate exibido nos detalhes é calculado com base no nível atual. No nível 1001, o personagem desperta e muda de aparência. A evolução nos tutoriais e nos testes de mundos fica restrita à sessão de prática ou teste.

## Quando o combate termina {#battle-end}
Ao derrotar o último inimigo de um combate, você ouve o som de fim de batalha. Se estiver usando a música padrão, a faixa da fase volta a tocar em seguida. Com o Reprodutor de música ligado, as trocas seguem as preferências da sua biblioteca.`
  },
  "challenge": {
    title: "Masmorras do Desafio",
    source: `Na tela de título, abra Jogar e escolha Desafio. Você pode explorar 101 masmorras em 11 mundos.

## Escolher uma masmorra {#select}
Todas as masmorras estão disponíveis desde o início. Se estiver começando, experimente a Floresta dos iniciantes no Mundo da natureza (mundo A). Indicações como mundo A são os identificadores usados em Yu Roguelike.
Antes de entrar, consulte o nível recomendado e o número de andares nos detalhes. A dificuldade da masmorra determina a força dos inimigos. Seu personagem entra com o nível e o equipamento que ganhou no jogo principal. O EXP e a evolução obtidos no Desafio também valem no jogo principal.

## Masmorras comuns e mistas {#layouts}
Uma masmorra comum gera o terreno de acordo com o tipo selecionado. Uma masmorra mista sorteia um método de geração ou um mundo para cada andar. Quando o mundo sorteado tem vários andares, um deles é escolhido. O visual do terreno também segue os atributos do mundo do Desafio selecionado.

## Retomar um desafio {#resume}
Na tela de escolha do mundo, use Retomar desafio para voltar ao andar salvo. O Desafio guarda seus registros e seu progresso à parte dos demais modos. Registros de versões antigas com evolução separada do personagem são preservados. Para revisitar uma masmorra que ficou em andamento nesse tipo de salvamento, comece uma partida nova.
Veja [Quando o combate termina](article:combat#battle-end) para saber como funciona o som de fim de batalha e a troca da música padrão.`
  },
  "free-play": {
    title: "Começar no Jogo livre",
    source: `Para escolher a masmorra e a forma de gerar o terreno, abra Jogar na tela de título e selecione Jogo livre.

## Começar uma aventura {#depart}
Escolha o mundo, a masmorra e o gerador. Confira suas escolhas e selecione Nova partida (desde o 1º andar). Os mundos A a J têm dez masmorras cada. O mundo X tem uma. Para percorrer o terreno sem encontrar inimigos, ative o Modo exploração antes de começar.

## Geração avançada {#generation}
Abra Geração avançada para definir quais opções podem sair no sorteio e o peso de cada uma. Nessa tela, também é possível consultar o tamanho e a semente do mapa. Salve as combinações mais usadas nos favoritos para encontrá-las depois.
Para reproduzir o terreno, anote o gerador, a semente, o tamanho do mapa, as demais opções de geração e os mods que estavam ativos.

## Continuar uma partida {#resume}
Se Continuar estiver disponível, verifique o destino e o andar. Uma nova partida pode afetar um ponto salvo. Confira as mudanças na tela de confirmação. Se quiser jogar a partir do ponto salvo, cancele a nova partida e selecione Continuar.`
  },
  "mugen-jigen": {
    title: "Viajar pelo Mugen Jigen",
    source: `Na tela de título, selecione Jogar e depois Mugen Jigen. Conforme você sobe, o jogo sorteia novos mundos para visitar.

## Visitar mundos {#visits}
Escolha Começar aventura para sortear seu primeiro mundo. Cada mundo tem terreno próprio e condições para liberar as escadas. Há andares com combate e andares só de exploração. Confira as instruções ao chegar.
Se o mundo sorteado tiver vários andares, um deles passa a ser um andar no Mugen Jigen.

## Retomar uma aventura {#resume}
Abra uma aventura salva pelo menu do Mugen Jigen. Se os mods ativos forem os mesmos, você volta à visita que salvou. Se a configuração tiver mudado, o andar alcançado e a evolução do personagem são preservados e o jogo gera uma nova visita para aquele andar.
Por exemplo, se você mudar os mods no meio do andar 120, vai retomar em um novo andar 120. Leia [Configuração de mods e dados salvos](article:mods#saves) para conferir as diferenças entre os modos.`
  },
  "generated-worlds": {
    title: "Escolher um mundo do MME",
    source: `Escolha Jogar e depois MME na tela de título para explorar outros terrenos e paisagens. Os combates, o terreno e os objetivos dependem do mundo escolhido.

## Escolher um mundo {#select}
- Em Sorteio, escolha o método, o tema ou o tipo de paisagem. Depois selecione Sortear e jogar.
- Em Escolher mundo, filtre por categoria ou use a busca. Confira a carga estimada e os mods exigidos nos detalhes e selecione Jogar no mundo selecionado.
- Use Aplicar ao jogo livre para disponibilizar o mundo escolhido como destino do Jogo livre.

Para excluir mundos pesados do sorteio, desative Incluir mundos pesados e experimentais.

## Reproduzir o terreno {#seed}
A semente é o número usado para gerar o terreno. Para reproduzir um mundo, use a mesma semente, as mesmas opções de geração e a mesma configuração de mods. Escolha um mundo e edite o campo Semente para começar com o número desejado.

## Retomar no MME {#resume}
Abra Partidas salvas e escolha Retomar partida de MME. O jogo confere o mundo salvo e os mods exigidos com a configuração atual. Se a partida salva não abrir, consulte [Configuração de mods e dados salvos](article:mods#saves) antes de alterar alguma coisa.`
  },
  "block-dim": {
    title: "Explorar o BlockDim",
    source: `Na tela de título, abra Jogar e selecione BlockDim. Combine uma dimensão com três blocos para montar a masmorra que você vai explorar. [Praticar no BlockDim](lesson:block-dim)

## Escolher uma combinação {#dimensions}
| Campo | Como funciona |
| --- | --- |
| Dimensão | Escolha uma entre 26 dimensões. Ela define o nível inicial e outros valores de partida. |
| 1º, 2º e 3º | Os blocos combinam tipos de gerador, largura, profundidade e modificadores de nível. |
| NESTED | Este valor é definido separadamente. Consulte os detalhes da combinação depois de alterá-lo. |

Selecione os quatro itens na aba Configuração. Abra Detalhes da combinação para consultar nível recomendado, profundidade, semente e os geradores que podem ser combinados. Na aba Sorteio da combinação, você pode sortear os blocos.

## Jogar e salvar uma combinação {#launch}
Escolha Jogar com esta combinação para explorar as opções que aparecem na tela. Para sortear uma combinação próxima do nível atual do personagem, selecione Sortear para o nível atual e jogar.
Em Histórico e partidas salvas, você encontra as partidas anteriores e os favoritos. Salve uma combinação para recuperar a seleção depois. Se um item precisar de um mod que não está instalado, instale-o ou selecione outro item.`
  },
  "workshop": {
    title: "Criar em Meus mundos",
    source: `Na tela de título, abra Outros e escolha Meus mundos. No Modo Deus, você pode colocar terrenos e inimigos e jogar no mundo que montou. [Praticar a criação de um mundo](lesson:workshop)

## Editar com o Popit {#edit}
Pressione \`Tab\` no teclado, toque em Popit ou pressione o botão de detalhes indicado nos controles. Escolha a ferramenta para o que você quer criar.

| O que você quer fazer | Opção do Popit |
| --- | --- |
| Adicionar pisos ou paredes | Pincel de piso ou de parede em Ferramentas |
| Colocar inimigos ou objetos | Bolsa de itens |
| Colocar setas, adesivos ou pinturas | Decorações |
| Mover ou editar um objeto que já colocou | Cursor Popit |

A ponta do Cursor Popit é marcada por dois anéis. Arraste o objeto com o mouse ou o dedo. No controle, leve o cursor até o objeto e pressione Selecionar para pegá-lo. Mova o objeto e pressione Selecionar de novo para soltá-lo. A prévia mostra a ferramenta ou o material selecionado. Mantenha o mesmo material selecionado para colocá-lo mais de uma vez.
No Modo Deus, os inimigos não podem ferir seu personagem. Use o botão na tela, a tecla \`T\` ou a direção para cima no controle para parar ou retomar o tempo do mundo. Um contorno verde indica que o objeto está pausado para edição. No computador ou no toque, escolha Concluir edição para liberar os objetos. No controle, feche o Popit por completo.

## Gerar o mundo de novo {#regenerate}
Abra Ferramentas no Popit e escolha Gerar mundo. Leia a confirmação antes de continuar. A geração recria o terreno e redefine os objetos colocados. Para guardar o trabalho atual, pause e escolha Salvar projeto antes.
O Popit fecha quando você confirma. Assim que a geração terminar, você poderá se mover de novo no Modo Deus. Para seguir editando o mundo atual, cancele antes de gerar.

## Testar agora ou jogar desde o início {#playtest}
| Modo | Como começar | Ao voltar |
| --- | --- | --- |
| Teste em tempo real | Escolha Teste em tempo real, pressione \`G\` ou use a direção para baixo no controle. | Selecione Voltar ao Modo Deus ou chegue a 0 HP. As mudanças que ocorreram no teste ficam no mundo. |
| Partida completa | Pause, abra Visão geral e escolha Partida completa. | Selecione Voltar à edição na aba Visão geral para restaurar o projeto de antes do teste. |

Você pode definir o nível do personagem e dos inimigos no projeto. O nível automático dos inimigos é baseado no nível do personagem ao começar o teste. A música padrão muda quando o combate começa durante um teste. Ao colocar inimigos no Modo Deus, a música de exploração continua tocando.

## Guardar seu trabalho {#projects}
Pause e escolha Salvar projeto para guardar suas edições. Use Salvar como para preservar outra versão. Abra um projeto salvo na lista de projetos. Se o mapa usar uma imagem fixa, importe a imagem e use as ferramentas de passagem para indicar por onde o personagem pode andar. Confira os caminhos em um teste.
Para levar um projeto a outro dispositivo ou navegador, abra-o no ambiente de origem. Pause o jogo, abra “Personagem” e entre em “Informações e exportação do projeto”. Escolha “Exportar projeto” para salvar um arquivo .yuworld.json. No destino, abra “Outros” e depois “Meus mundos” na tela de título. Escolha “Abrir um arquivo de projeto” e selecione o arquivo. Depois de abrir o projeto, escolha “Salvar projeto” no menu de pausa para mantê-lo na lista. Se o jogo indicar que precisa de mods, instale as versões pedidas.

Para usar seu mundo como destino na aventura principal, escolha “Exportar como mod para a aventura”. Importe o arquivo .yuactionmod em “Gerenciar mods”, na tela de título.`
  },
  "mods": {
    title: "Gerenciar mods",
    source: `Mods são pacotes com recursos como formas de gerar o terreno, imagens e sons. Antes de alterar a configuração, termine a partida e abra Gerenciar mods na tela de título.

## Instalar pacotes e dependências {#dependencies}
Para adicionar um pacote, escolha Verificar e importar e selecione um arquivo .yuactionmod. Se o pacote depender de outro, instale e ative primeiro o pacote exigido. Você pode ativar ou desativar pacotes individuais na lista.

| Ação em lote | O que muda |
| --- | --- |
| Instalar ou atualizar todos os mods disponíveis | Instala e ativa as versões mais recentes da distribuição atual. |
| Atualizar os mods ativos | Atualiza os mods ativos que fazem parte da distribuição. |
| Desativar todos os mods adicionais (jogo base) | Desativa os pacotes adicionais e mantém os arquivos. |

Normalmente, o jogo abre com a última configuração aplicada. Para voltar ao jogo base, escolha Desativar todos os mods adicionais (jogo base) e confira a tela de confirmação. Uma ação agendada em Mods na próxima inicialização será tentada uma vez ao abrir o jogo de novo. Se for preciso descartar dados salvos, o jogo abre com a configuração atual.

## Mudanças que afetam partidas salvas {#saves}
Se um ponto salvo da partida normal ou do BlockDim usar um mod que você deseja alterar, o jogo pede confirmação antes de descartá-lo. Cancele a alteração se quiser retomar a partir desse ponto.
Os mods necessários para uma partida independente do MME ficam protegidos. Para alterar a configuração em lote, confira na tela de confirmação quais partidas teriam de ser descartadas. Se só quiser descartar a partida do MME, abra o MME, entre em Partidas salvas e confira o item antes de confirmar. O Mugen Jigen pode gerar uma nova visita e preservar o andar alcançado e a evolução do personagem. [Retomar no Mugen Jigen](article:mugen-jigen#resume)`
  },
  "music": {
    title: "Usar o Reprodutor de música",
    source: `Durante uma aventura, pause, selecione Música e escolha Abrir reprodutor de música.

## Tocar suas próprias músicas {#player}
Adicione arquivos de áudio em Biblioteca ou vincule uma pasta se o dispositivo permitir. Na aba Reprodutor, ative Músicas do usuário e selecione uma faixa.
Escolha se quer ouvir as faixas em ordem ou no modo aleatório. Em Avançar faixa, selecione Fim da faixa para manter a mesma música ao mudar de andar. Se escolher Fim da faixa ou mudança de andar, cada um desses eventos avança para a próxima. Em Só na mudança de andar, a faixa escolhida se repete enquanto você está no mesmo andar. Para voltar à música padrão, escolha Desativar músicas da biblioteca e voltar à música padrão na aba Música do menu de pausa.

Em “Biblioteca”, selecione uma faixa da lista e use “Mover a faixa para cima” ou “Mover a faixa para baixo” para mudar sua posição. Para tirar só uma faixa, escolha “Remover a faixa selecionada”. Para tirar da lista as faixas de uma pasta, use “Abrir a lista de pastas”, selecione a pasta e escolha “Desvincular a pasta selecionada”. “Remover todos os vínculos” desvincula todas as pastas e esvazia a lista, inclusive as faixas adicionadas separadamente. Leia o aviso e confirme de novo ou volte para cancelar. Os arquivos de áudio originais continuam no dispositivo.

## Ajustar o som {#effects}
Na aba Som, use o Equalizador para ajustar o equilíbrio entre as frequências, o De-esser para suavizar sons agudos estridentes ou a Correção de volume e limitador para reduzir diferenças entre faixas e picos de volume. Selecione Aplicar e voltar para guardar as alterações.
No Android, você pode precisar selecionar os arquivos de música de novo. Se uma faixa não aparecer, consulte [Solução de problemas](article:troubleshooting#problems).

## Analisar a sonoridade das faixas {#analyze}
No player de música, abra “Som” → “Correção de sonoridade e limitador” → “Abrir as configurações avançadas” para medir a sonoridade das faixas. “Analisar a faixa selecionada” mede apenas a faixa selecionada. “Parar a reprodução e analisar as faixas restantes” mede as faixas sem resultado, e “Parar a reprodução e analisar todas as faixas” mede de novo até as que já foram analisadas. As duas opções em lote param a reprodução. Para interromper a análise, escolha “Cancelar a análise”.

Para apagar os resultados salvos, escolha “Limpar o cache de análise”. Quando aparecer “Selecione de novo para confirmar”, escolha o mesmo item mais uma vez. A lista de faixas, os arquivos de áudio originais e os ajustes de som são preservados.

“Redefinir a normalização e o nivelador” restaura os padrões da normalização e do nivelador. Escolha esse item e selecione-o novamente quando aparecer “Selecione de novo para confirmar”. Para salvar esses ajustes, escolha “Aplicar e voltar”.`
  },
  "settings": {
    title: "Configurações e dados salvos",
    source: `Abra Configurações na tela de título ou no menu de pausa.

## Encontrar uma configuração {#options}
| Aba | Principais opções |
| --- | --- |
| Jogo | Ataque automático, batalha automática e o que fazer depois de concluir uma exploração normal. |
| Controles | Modo do cursor, auxílio de mira, vibração e inversão vertical do analógico direito. |
| Tela | Tamanho do texto e da interface, tremor de tela e rotas até inimigos e escadas. |
| Áudio | Volume geral, música, efeitos sonoros, sons do ambiente e som durante a pausa. |
| Mods e visibilidade | Qualidade dos efeitos do ambiente, partículas e ajustes para reduzir escuridão, luzes intermitentes ou brilho. |
| Dados | Exportação e importação do progresso. |

## Transferir dados salvos {#saves}
No dispositivo ou navegador de origem, abra “Configurações” na tela de título, entre em “Dados” e escolha “Exportar dados de salvamento”. O arquivo JSON reúne o progresso do personagem, os salvamentos de aventura de cada modo e as configurações. No destino, escolha “Importar dados de salvamento” na mesma tela e selecione o arquivo. Ao confirmar, você substitui o personagem, os salvamentos de aventura e as configurações que já estão no destino. Exporte primeiro o progresso que quiser guardar e confira na confirmação o que será substituído.

Os projetos de Meus mundos, a biblioteca de música e os pacotes de mods ficam fora desse arquivo JSON. Transfira os projetos como arquivos .yuworld.json e instale no destino as versões dos mods necessários. Na “Biblioteca”, adicione de novo os arquivos de áudio originais ou vincule a pasta novamente, se o novo ambiente permitir.

## Pausar e continuar {#continue}
Para interromper uma aventura, pause e volte à tela de título pela aba Sistema. Escolha Continuar para uma partida normal ou a opção de retomada do próprio modo para Desafio, MME e outros. Para carregar um jogo salvo no navegador, abra o mesmo endereço no navegador em que você salvou.`
  },
  "troubleshooting": {
    title: "Solução de problemas",
    source: `Antes de mexer nas configurações ou nos dados salvos, confira a mensagem na tela e o destino selecionado.

## O que conferir em cada situação {#problems}
| O que aconteceu | O que conferir |
| --- | --- |
| Os dados salvos sumiram | Abra o mesmo endereço no aplicativo ou navegador em que salvou. Confira também os menus de retomada do MME e do Desafio. |
| Um mundo está indisponível | Verifique os mods exigidos em Escolher mundo. Na tela de título, abra Gerenciar mods e ative os pacotes necessários. |
| Um mod não desativa | Veja se uma partida salva depende dele. Para continuar a partida, mantenha os mods como estão e retome a partir do salvamento. |
| A música não toca | Selecione o arquivo ou pasta de novo na biblioteca e verifique se a opção Músicas do usuário está ativa. Dependendo da situação, dá para jogar este andar com a música padrão. |
| A tela está muito escura ou muito clara | Abra Configurações e escolha Mods e visibilidade para ajustar a redução de escuridão, luzes intermitentes ou brilho. |
| O controle não move o personagem | Verifique a conexão e pressione um botão na tela do jogo. Se o jogo estiver pausado, selecione Retomar. |

Se o carregamento ou a retomada falhar, anote a mensagem, o destino e os mods ativos. Antes de importar ou descartar uma partida, confira quais dados serão afetados para preservar as partidas que você quer continuar.
[Configurações e dados salvos](article:settings#saves)`
  },
  "glossary": {
    title: "Glossário",
    source: `Consulte os termos usados na tela e neste guia.

## Termos de aventura {#play-terms}
| Termo | Significado |
| --- | --- |
| HP | Vida do personagem ou de um inimigo. Com 0 HP, o personagem não pode continuar lutando naquela partida. |
| EXP | Pontos de experiência. Junte EXP para subir de nível. |
| Lv | Nível. Indica a evolução do personagem ou a força do inimigo. |
| Semente | Número usado para gerar um mundo. |
| Continuar | Voltar a uma aventura que foi salva no ponto em que parou. |
| Modo exploração | Opção para começar uma partida sem inimigos. |
| Mod | Pacote que adiciona terreno, recursos ou outros elementos. |
| Jogo base (vanilla) | Configuração com os mods adicionais desativados. |

## Termos de criação {#create-terms}
| Termo | Significado |
| --- | --- |
| Modo Deus | Estado de edição em Meus mundos. Os ataques dos inimigos não causam dano ao personagem. |
| Popit | Menu de seleção de ferramentas e materiais. |
| Cursor Popit | Cursor para selecionar, pegar e colocar objetos. |
| Teste em tempo real | Teste o mundo nas condições atuais da edição. |
| Partida completa | Jogue no mundo e restaure as condições iniciais ao voltar à edição. |

[Jogar no mundo que você criou](article:workshop#playtest)`
  }
});
