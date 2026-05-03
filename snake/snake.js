(function() {
    
    const GRID_SIZE = 10;          // поле 10x10
    const MOVE_INTERVAL_MS = 500;  // 0.5 сек на шаг

    // Направления (векторы)
    const Direction = {
        UP:    { x: 0,  y: -1 },
        DOWN:  { x: 0,  y: 1 },
        LEFT:  { x: -1, y: 0 },
        RIGHT: { x: 1,  y: 0 }
    };

    
    class GameBoard {
        #gridElement;       // таблица DOM
        #rows;              // количество строк
        #cols;              // количество столбцов

        constructor(rows, cols, containerId) {
            this.#rows = rows;
            this.#cols = cols;
            const table = document.getElementById(containerId);
            if (!table) throw new Error('Таблица не найдена');
            this.#gridElement = table;
            this.#renderEmptyGrid();
        }

        
        #renderEmptyGrid() {
            const tbody = this.#gridElement.querySelector('tbody') || document.createElement('tbody');
            tbody.innerHTML = '';
            for (let row = 0; row < this.#rows; row++) {
                const tr = document.createElement('tr');
                for (let col = 0; col < this.#cols; col++) {
                    const td = document.createElement('td');
                    td.dataset.x = col;
                    td.dataset.y = row;
                    tr.appendChild(td);
                }
                tbody.appendChild(tr);
            }
            if (!this.#gridElement.querySelector('tbody')) {
                this.#gridElement.appendChild(tbody);
            }
        }

        // очистка всех классов у клетки
        #clearCellClasses(x, y) {
            const cell = this.#getCell(x, y);
            if (cell) {
                cell.classList.remove('snake', 'apple');
            }
        }

        // получить DOM-клетку по координатам
        #getCell(x, y) {
            const row = this.#gridElement.querySelector(`tbody tr:nth-child(${y + 1})`);
            if (!row) return null;
            return row.children[x];
        }

        // публичный метод: установить класс клетке
        setCellType(x, y, type) {
            const cell = this.#getCell(x, y);
            if (!cell) return;
            this.#clearCellClasses(x, y);
            if (type === 'snake') {
                cell.classList.add('snake');
            } else if (type === 'apple') {
                cell.classList.add('apple');
            }
        }

        
        renderFromState(snakeCoords, appleCoord) {
            // сбросить все клетки
            for (let y = 0; y < this.#rows; y++) {
                for (let x = 0; x < this.#cols; x++) {
                    this.#clearCellClasses(x, y);
                }
            }
            // отрисовать змейку
            snakeCoords.forEach(segment => {
                this.setCellType(segment.x, segment.y, 'snake');
            });
            // отрисовать яблоко
            if (appleCoord) {
                this.setCellType(appleCoord.x, appleCoord.y, 'apple');
            }
        }
    }

    
    class Snake {
        #body;        // массив координат {x, y} от головы к хвосту
        #direction;   // текущее направление
        #nextDirection; // запланированное направление (для сглаживания)

        constructor(initialBody, startDirection) {
            this.#body = [...initialBody];
            this.#direction = { ...startDirection };
            this.#nextDirection = { ...startDirection };
        }

        // геттер для тела (копия для безопасности)
        get body() {
            return this.#body.map(seg => ({ ...seg }));
        }

        get head() {
            return { ...this.#body[0] };
        }

        // изменение направления (если не противоположное)
        setDirection(newDir) {
            const isOpposite = (this.#direction.x === -newDir.x && this.#direction.y === -newDir.y);
            if (!isOpposite) {
                this.#nextDirection = { ...newDir };
            }
        }

        // применение запланированного направления
        #commitDirection() {
            this.#direction = { ...this.#nextDirection };
        }

        // движение: добавляем новую голову, убираем хвост 
        move(grow = false) {
            this.#commitDirection();
            const newHead = {
                x: this.#body[0].x + this.#direction.x,
                y: this.#body[0].y + this.#direction.y
            };
            this.#body.unshift(newHead);
            if (!grow) {
                this.#body.pop();
            }
            return newHead;
        }

        // проверка столкновения головы с телом (исключая саму голову)
        isSelfCollision() {
            const head = this.#body[0];
            for (let i = 1; i < this.#body.length; i++) {
                if (this.#body[i].x === head.x && this.#body[i].y === head.y) {
                    return true;
                }
            }
            return false;
        }

        // увеличить длину 
        increaseLength() {
            
        }

        // получить копию тела (для проверок)
        getBodyCopy() {
            return this.body;
        }
    }

    
    class Apple {
        #position;  // {x, y} или null

        constructor() {
            this.#position = null;
        }

        get position() {
            return this.#position ? { ...this.#position } : null;
        }

        // случайная генерация с учётом занятых клеток
        generateRandom(snakeCoords) {
            const totalCells = GRID_SIZE * GRID_SIZE;
            if (snakeCoords.length >= totalCells) {
                this.#position = null; // поле заполнено, победа
                return false;
            }

            const occupiedSet = new Set(snakeCoords.map(seg => `${seg.x},${seg.y}`));
            const freeCells = [];
            for (let i = 0; i < GRID_SIZE; i++) {
                for (let j = 0; j < GRID_SIZE; j++) {
                    if (!occupiedSet.has(`${j},${i}`)) {
                        freeCells.push({ x: j, y: i });
                    }
                }
            }
            if (freeCells.length === 0) {
                this.#position = null;
                return false;
            }
            const randomIndex = Math.floor(Math.random() * freeCells.length);
            this.#position = { ...freeCells[randomIndex] };
            return true;
        }

        // удалить яблоко (съедено)
        remove() {
            this.#position = null;
        }

        // установить позицию принудительно (для рестарта)
        setPosition(coord) {
            if (coord) this.#position = { ...coord };
            else this.#position = null;
        }
    }

    
    class SnakeGame {
        #board;            // GameBoard
        #snake;            // Snake
        #apple;            // Apple
        #score;            // текущий счёт (очки)
        #bestScore;        // лучший счёт (из localStorage)
        #gameInterval;     // интервал движения
        #isGameActive;     // идёт ли игра (движение, управление)
        #pendingRestart;   // флаг для блокировки повторных рестартов
        #uiElements;       // DOM элементы для UI

        constructor() {
            this.#board = new GameBoard(GRID_SIZE, GRID_SIZE, 'snakeGrid');
            this.#apple = new Apple();
            this.#score = 0;
            this.#bestScore = this.#loadBestScore();
            this.#isGameActive = false;
            this.#pendingRestart = false;

            this.#uiElements = {
                currentScoreSpan: document.getElementById('currentScore'),
                bestScoreSpan: document.getElementById('bestScore'),
                restartBtn: document.getElementById('restartButton')
            };

            this.#updateScoreUI();
            this.#updateBestUI();

            this.#initEventListeners();
            this.#drawInitialStaticField();
        }

        // загрузка рекорда из localStorage
        #loadBestScore() {
            const saved = localStorage.getItem('snakeBestScore');
            return saved ? parseInt(saved, 10) : 0;
        }

        // сохранение рекорда
        #saveBestScore(score) {
            if (score > this.#bestScore) {
                this.#bestScore = score;
                localStorage.setItem('snakeBestScore', score);
                this.#updateBestUI();
            }
        }

        // обновление UI текущего счёта
        #updateScoreUI() {
            if (this.#uiElements.currentScoreSpan) {
                this.#uiElements.currentScoreSpan.textContent = this.#score;
            }
        }

        // обновление UI рекорда
        #updateBestUI() {
            if (this.#uiElements.bestScoreSpan) {
                if (this.#bestScore === 0) {
                    this.#uiElements.bestScoreSpan.textContent = '—';
                } else {
                    this.#uiElements.bestScoreSpan.textContent = this.#bestScore;
                }
            }
        }

        // старт нового раунда (рестарт)
        #startGameRound() {
            if (this.#gameInterval) clearInterval(this.#gameInterval);

            // начальные параметры змейки: центр, длина 2
            const center = Math.floor(GRID_SIZE / 2);
            const initialSnake = [
                { x: center, y: center },      // голова
                { x: center - 1, y: center }    // хвост
            ];
            const startDir = Direction.RIGHT;

            this.#snake = new Snake(initialSnake, startDir);
            this.#score = 0;
            this.#updateScoreUI();
            this.#isGameActive = true;

            // спрятать кнопку рестарта
            this.#uiElements.restartBtn.classList.add('hidden');

            // сгенерировать яблоко (не на змейке)
            const success = this.#apple.generateRandom(this.#snake.body);
            if (!success) {
                // если поле переполнено 
                this.#apple.setPosition({ x: 5, y: 5 });
            }

            this.#redrawField();

            // запуск движения
            this.#gameInterval = setInterval(() => this.#gameTick(), MOVE_INTERVAL_MS);
        }

        
        #gameTick() {
            if (!this.#isGameActive) return;

            const willEat = this.#apple.position && 
                (this.#snake.head.x === this.#apple.position.x && this.#snake.head.y === this.#apple.position.y);

            
            const newHead = this.#snake.move(willEat);

            
            if (newHead.x < 0) newHead.x = GRID_SIZE - 1;
            if (newHead.x >= GRID_SIZE) newHead.x = 0;
            if (newHead.y < 0) newHead.y = GRID_SIZE - 1;
            if (newHead.y >= GRID_SIZE) newHead.y = 0;

            
            if (this.#snake.body[0].x !== newHead.x || this.#snake.body[0].y !== newHead.y) {
                
                this.#snake.body[0] = newHead;
            }

            // проверка самопересечения
            if (this.#snake.isSelfCollision()) {
                this.#endGame();
                return;
            }

            // обработка поедания яблока
            if (willEat) {
                this.#score++;
                this.#updateScoreUI();
                this.#apple.remove();
                // генерируем новое яблоко
                const generated = this.#apple.generateRandom(this.#snake.body);
                if (!generated) {
                    // если нет свободных клеток  игрок победил
                    this.#endGame(true);
                    return;
                }
            }

            this.#redrawField();
        }

        // завершение игры
        #endGame(isWin = false) {
            if (!this.#isGameActive) return;
            this.#isGameActive = false;
            if (this.#gameInterval) {
                clearInterval(this.#gameInterval);
                this.#gameInterval = null;
            }

            // проверка рекорда
            if (this.#score > this.#bestScore) {
                this.#saveBestScore(this.#score);
            }

            // показать кнопку рестарта
            this.#uiElements.restartBtn.classList.remove('hidden');
        }

        // перерисовка поля на основе текущего состояния
        #redrawField() {
            this.#board.renderFromState(this.#snake.body, this.#apple.position);
        }

        // отрисовка статического поля (без змейки, только сетка)
        #drawInitialStaticField() {
            const emptySnake = [];
            this.#board.renderFromState(emptySnake, null);
        }

        // обработка нажатий клавиш
        #handleKeydown(e) {
            if (!this.#isGameActive) return;

            const key = e.key;
            let newDir = null;
            if (key === 'ArrowUp') newDir = Direction.UP;
            else if (key === 'ArrowDown') newDir = Direction.DOWN;
            else if (key === 'ArrowLeft') newDir = Direction.LEFT;
            else if (key === 'ArrowRight') newDir = Direction.RIGHT;

            if (newDir) {
                e.preventDefault();
                this.#snake.setDirection(newDir);
            }
        }

        // обработчик клика по полю (начало игры)
        #handleFieldClick(e) {
            if (!this.#isGameActive && !this.#gameInterval) {
                this.#startGameRound();
            }
        }

        #restartGame() {
            if (this.#pendingRestart) return;
            this.#pendingRestart = true;
            if (this.#gameInterval) clearInterval(this.#gameInterval);
            this.#isGameActive = false;
            this.#startGameRound();
            setTimeout(() => { this.#pendingRestart = false; }, 100);
        }

        #initEventListeners() {
            document.addEventListener('keydown', this.#handleKeydown.bind(this));
            const field = document.getElementById('snakeGrid');
            if (field) {
                field.addEventListener('click', this.#handleFieldClick.bind(this));
            }
            const restartBtn = this.#uiElements.restartBtn;
            if (restartBtn) {
                restartBtn.addEventListener('click', () => {
                    this.#restartGame();
                });
            }
        }

        // внешний старт 
        init() {
            this.#drawInitialStaticField();
            // рекорд уже отображён, ждём клик
            this.#isGameActive = false;
            if (this.#uiElements.restartBtn) {
                this.#uiElements.restartBtn.classList.add('hidden');
            }
        }
    }

    // запуск игры после загрузки DOM
    window.addEventListener('DOMContentLoaded', () => {
        const game = new SnakeGame();
        game.init();
    });
})();