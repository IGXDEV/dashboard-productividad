class DashboardApp {
    constructor() {
        // Estado Inicial
        this.tasks = JSON.parse(localStorage.getItem('tasks')) || [];
        this.timer = {
            time: 25 * 60,
            mode: 'work', // work | short | long
            isActive: false,
            interval: null,
            totalSeconds: 25 * 60
        };
        this.filter = 'all';
        
        // Configuración
        this.modes = {
            work: 25 * 60,
            short: 5 * 60,
            long: 15 * 60
        };

        // Inicializar
        this.initTheme();
        this.cacheDOM();
        this.bindEvents();
        this.render();
    }

    cacheDOM() {
        this.dom = {
            taskList: document.getElementById('task-list'),
            taskForm: document.getElementById('task-form'),
            modal: document.getElementById('modal'),
            timerDisplay: document.getElementById('timer-display'),
            timerCircle: document.querySelector('.progress-ring__circle'),
            notification: document.getElementById('notification'),
            stats: {
                pending: document.getElementById('stat-pending'),
                completed: document.getElementById('stat-completed'),
                sessions: document.getElementById('stat-sessions')
            }
        };
    }

    bindEvents() {
        // Modal
        document.getElementById('btn-open-modal').addEventListener('click', () => this.toggleModal(true));
        document.getElementById('btn-close-modal').addEventListener('click', () => this.toggleModal(false));
        document.getElementById('btn-cancel').addEventListener('click', () => this.toggleModal(false));
        
        // Formulario
        this.dom.taskForm.addEventListener('submit', (e) => {
            e.preventDefault();
            this.addTask();
        });

        // Filtros (Event Delegation)
        document.querySelector('.filters').addEventListener('click', (e) => {
            if (e.target.classList.contains('filter-btn')) {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.filter = e.target.dataset.filter;
                this.renderTasks();
            }
        });

        // Lista de Tareas (Event Delegation)
        this.dom.taskList.addEventListener('click', (e) => {
            const id = Number(e.target.closest('.task-item')?.dataset.id);
            if (!id) return;

            if (e.target.classList.contains('check-btn') || e.target.type === 'checkbox') {
                this.toggleTask(id);
            } else if (e.target.classList.contains('delete-btn')) {
                this.deleteTask(id);
            }
        });

        // Timer Controls
        document.getElementById('btn-timer-toggle').addEventListener('click', (e) => this.toggleTimer(e.target));
        document.getElementById('btn-timer-reset').addEventListener('click', () => this.resetTimer());
        
        document.querySelector('.timer-modes').addEventListener('click', (e) => {
            if(e.target.classList.contains('mode-btn')) {
                this.setTimerMode(e.target.dataset.mode);
                document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
            }
        });

        // Tema
        document.getElementById('theme-toggle').addEventListener('click', () => this.toggleTheme());

        // Shortcuts Globales
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
                e.preventDefault();
                this.toggleModal(true);
            }
            if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
                e.preventDefault();
                this.toggleTheme();
            }
        });
    }

    // --- LÓGICA DE TAREAS ---

    addTask() {
        const title = document.getElementById('input-title').value;
        const priority = document.getElementById('input-priority').value;
        const date = document.getElementById('input-date').value;

        const newTask = {
            id: Date.now(),
            title,
            priority,
            date,
            completed: false
        };

        this.tasks.push(newTask);
        this.save();
        this.render();
        this.toggleModal(false);
        this.dom.taskForm.reset();
        this.showNotification('Tarea agregada con éxito');
    }

    toggleTask(id) {
        const task = this.tasks.find(t => t.id === id);
        task.completed = !task.completed;
        this.save();
        this.render();
    }

    deleteTask(id) {
        if(confirm('¿Eliminar esta tarea?')) {
            this.tasks = this.tasks.filter(t => t.id !== id);
            this.save();
            this.render();
        }
    }

    // --- LÓGICA DEL TIMER ---

    toggleTimer(btn) {
        if (this.timer.isActive) {
            clearInterval(this.timer.interval);
            this.timer.isActive = false;
            btn.textContent = 'Continuar';
        } else {
            this.timer.interval = setInterval(() => this.tick(), 1000);
            this.timer.isActive = true;
            btn.textContent = 'Pausar';
        }
    }

    tick() {
        if (this.timer.time > 0) {
            this.timer.time--;
            this.updateTimerDisplay();
        } else {
            this.finishSession();
        }
    }

    finishSession() {
        clearInterval(this.timer.interval);
        this.timer.isActive = false;
        document.getElementById('btn-timer-toggle').textContent = 'Iniciar';
        
        if(this.timer.mode === 'work') {
            let sessions = Number(localStorage.getItem('sessions') || 0) + 1;
            localStorage.setItem('sessions', sessions);
            this.showNotification('🎉 ¡Sesión completada! Toma un descanso.');
            this.renderStats();
        } else {
            this.showNotification('⏰ Descanso terminado. ¡A trabajar!');
        }
        
        // Sonido simple de notificación
        const audio = new Audio('https://actions.google.com/sounds/v1/alarms/beep_short.ogg');
        audio.play();
    }

    setTimerMode(mode) {
        this.timer.mode = mode;
        this.timer.time = this.modes[mode];
        this.timer.totalSeconds = this.modes[mode];
        this.resetTimer();
    }

    resetTimer() {
        clearInterval(this.timer.interval);
        this.timer.isActive = false;
        this.timer.time = this.modes[this.timer.mode];
        this.updateTimerDisplay();
        document.getElementById('btn-timer-toggle').textContent = 'Iniciar';
    }

    updateTimerDisplay() {
        const minutes = Math.floor(this.timer.time / 60).toString().padStart(2, '0');
        const seconds = (this.timer.time % 60).toString().padStart(2, '0');
        this.dom.timerDisplay.textContent = `${minutes}:${seconds}`;
        document.title = `${minutes}:${seconds} - FocusDash`;

        // Animar circulo SVG
        const circle = this.dom.timerCircle;
        const radius = circle.r.baseVal.value;
        const circumference = radius * 2 * Math.PI;
        const offset = circumference - (this.timer.time / this.timer.totalSeconds) * circumference;
        circle.style.strokeDashoffset = offset;
    }

    // --- UI & UTILIDADES ---

    render() {
        this.renderTasks();
        this.renderStats();
        this.updateTimerDisplay();
    }

    renderTasks() {
        this.dom.taskList.innerHTML = '';
        
        const filteredTasks = this.tasks.filter(t => {
            if (this.filter === 'pending') return !t.completed;
            if (this.filter === 'completed') return t.completed;
            return true;
        });

        document.getElementById('empty-state').classList.toggle('hidden', filteredTasks.length > 0);

        const fragment = document.createDocumentFragment();
        
        filteredTasks.forEach(task => {
            const div = document.createElement('div');
            div.className = `task-item ${task.completed ? 'completed' : ''}`;
            div.dataset.id = task.id;
            
            // Colores de prioridad
            const priorityColors = { low: '#48bb78', medium: '#ecc94b', high: '#e53e3e' };
            
            div.innerHTML = `
                <input type="checkbox" class="check-btn" ${task.completed ? 'checked' : ''}>
                <div class="task-info">
                    <span class="task-title">${task.title}</span>
                    <div class="task-meta">
                        <span class="priority-badge" style="background: ${priorityColors[task.priority]}"></span>
                        ${task.priority.toUpperCase()} 
                        ${task.date ? `• 📅 ${task.date}` : ''}
                    </div>
                </div>
                <button class="btn-icon delete-btn" aria-label="Eliminar">🗑️</button>
            `;
            fragment.appendChild(div);
        });

        this.dom.taskList.appendChild(fragment);
    }

    renderStats() {
        this.dom.stats.pending.textContent = this.tasks.filter(t => !t.completada).length;
        this.dom.stats.completed.textContent = this.tasks.filter(t => t.completed).length;
        this.dom.stats.sessions.textContent = localStorage.getItem('sessions') || 0;
    }

    toggleModal(show) {
        this.dom.modal.classList.toggle('hidden', !show);
        if(show) document.getElementById('input-title').focus();
    }

    showNotification(msg) {
        const notif = this.dom.notification;
        notif.textContent = msg;
        notif.classList.add('show');
        setTimeout(() => notif.classList.remove('show'), 3000);
    }

    // --- PERSISTENCIA ---

    save() {
        localStorage.setItem('tasks', JSON.stringify(this.tasks));
    }

    initTheme() {
        const isDark = localStorage.getItem('theme') === 'dark';
        if (isDark) document.body.classList.add('dark-mode');
    }

    toggleTheme() {
        document.body.classList.toggle('dark-mode');
        localStorage.setItem('theme', document.body.classList.contains('dark-mode') ? 'dark' : 'light');
    }
}

// Iniciar App
const app = new DashboardApp();