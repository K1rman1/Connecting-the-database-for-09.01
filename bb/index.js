const express = require('express');
const session = require('express-session');
const path = require('path');
const { Sequelize, DataTypes, Op } = require('sequelize');
const app = express();
const PORT = 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(
    session({
        secret: 'secret-key',
        resave: false,
        saveUninitialized: false,
    })
);

// Инициализация Sequelize
const sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: './database.sqlite',
    logging: false
});

// Определение моделей
const Role = sequelize.define('Role', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    name: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false
    }
}, {
    tableName: 'roles',
    timestamps: false
});

const Position = sequelize.define('Position', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    name: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false
    }
}, {
    tableName: 'positions',
    timestamps: false
});

const Gender = sequelize.define('Gender', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    name: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false
    }
}, {
    tableName: 'genders',
    timestamps: false
});

const MaritalStatus = sequelize.define('MaritalStatus', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    name: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false
    }
}, {
    tableName: 'marital_statuses',
    timestamps: false
});

const User = sequelize.define('User', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    username: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false
    },
    role_id: {
        type: DataTypes.INTEGER,
        references: {
            model: Role,
            key: 'id'
        },
        onDelete: 'CASCADE'
    },
    position_id: {
        type: DataTypes.INTEGER,
        references: {
            model: Position,
            key: 'id'
        },
        onDelete: 'SET NULL'
    },
    gender_id: {
        type: DataTypes.INTEGER,
        references: {
            model: Gender,
            key: 'id'
        },
        onDelete: 'SET NULL'
    },
    marital_status_id: {
        type: DataTypes.INTEGER,
        references: {
            model: MaritalStatus,
            key: 'id'
        },
        onDelete: 'SET NULL'
    }
}, {
    tableName: 'users',
    timestamps: false
});

const LoginHistory = sequelize.define('LoginHistory', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    user_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
            model: User,
            key: 'id'
        },
        onDelete: 'CASCADE' 
    },
    username: {
        type: DataTypes.STRING,
        allowNull: false
    },
    timestamp: {
        type: DataTypes.STRING,
        allowNull: false
    }
}, {
    tableName: 'login_history',
    timestamps: false
});

// Определение связей
User.belongsTo(Role, { foreignKey: 'role_id' });
User.belongsTo(Position, { foreignKey: 'position_id' });
User.belongsTo(Gender, { foreignKey: 'gender_id' });
User.belongsTo(MaritalStatus, { foreignKey: 'marital_status_id' });
LoginHistory.belongsTo(User, { foreignKey: 'user_id' });

// Инициализация базы данных
async function initializeDatabase() {
    try {
        await sequelize.sync();
        
        // Вставка начальных данных
        await Role.bulkCreate([
            { name: 'Admin' },
            { name: 'Пользователь' }
        ], { ignoreDuplicates: true });
        
        await Position.bulkCreate([
            { name: 'Разработчик' },
            { name: 'Обыватель' }
        ], { ignoreDuplicates: true });
        
        await Gender.bulkCreate([
            { name: 'М' },
            { name: 'Ж' }
        ], { ignoreDuplicates: true });
        
        await MaritalStatus.bulkCreate([
            { name: 'Холост' },
            { name: 'Занят' }
        ], { ignoreDuplicates: true });
        
        console.log('База данных инициализирована.');
    } catch (error) {
        console.error('Ошибка инициализации базы данных:', error);
    }
}

initializeDatabase();

function isAuthenticated(req, res, next) {
    if (req.session.user) {
        next();
    } else {
        res.redirect('/login');
    }
}

app.get('/', (req, res) => {
    if (req.session.user) {
        res.redirect('/logs');
    } else {
        res.redirect('/login');
    }
});

app.get('/register', (req, res) => {
    if (req.session.user) {
        res.redirect('/logs');
    } else {
        res.sendFile(path.join(__dirname, 'views', 'register.html'));
    }
});

app.get('/login', (req, res) => {
    if (req.session.user) {
        res.redirect('/logs');
    } else {
        res.sendFile(path.join(__dirname, 'views', 'login.html'));
    }
});

app.post('/register', async (req, res) => {
    const { username, password, role_id, position_id, gender_id, marital_status_id } = req.body;

    try {
        // Проверяем, существует ли пользователь с таким именем
        const existingUser = await User.findOne({ where: { username } });
        if (existingUser) {
            return res.json({ error: 'Пользователь с таким именем уже существует' });
        }

        // Создаем нового пользователя
        const user = await User.create({
            username,
            password,
            role_id: parseInt(role_id),
            position_id: parseInt(position_id),
            gender_id: parseInt(gender_id),
            marital_status_id: parseInt(marital_status_id)
        });

        res.json({ success: true });
    } catch (error) {
        console.error('Ошибка при регистрации:', error);
        res.status(500).json({ error: 'Ошибка при регистрации' });
    }
});

app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    
    try {
        // Находим пользователя
        const user = await User.findOne({ 
            where: { username, password },
            include: [
                { model: Role, attributes: ['name'] },
                { model: Position, attributes: ['name'] },
                { model: Gender, attributes: ['name'] },
                { model: MaritalStatus, attributes: ['name'] }
            ]
        });

        if (user) {
            // Преобразуем user в обычный объект
            const userData = user.get({ plain: true });
            
            // Сохраняем данные пользователя в сессии
            req.session.user = {
                id: userData.id,
                username: userData.username,
                role: userData.Role ? userData.Role.name : null,
                position: userData.Position ? userData.Position.name : null,
                gender: userData.Gender ? userData.Gender.name : null,
                marital_status: userData.MaritalStatus ? userData.MaritalStatus.name : null,
                role_id: userData.role_id,
                position_id: userData.position_id,
                gender_id: userData.gender_id,
                marital_status_id: userData.marital_status_id
            };

            // Записываем историю входа
            const timestamp = new Date().toLocaleString('ru-RU');
            await LoginHistory.create({
                user_id: userData.id,
                username: userData.username,
                timestamp
            });

            res.redirect('/logs');
        } else {
            res.send(`<script>alert('Неверное имя пользователя или пароль'); window.location.href = '/login';</script>`);
        }
    } catch (error) {
        console.error('Ошибка базы данных при входе:', error);
        res.status(500).send('Ошибка базы данных');
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy(() => res.redirect('/login'));
});

app.get('/logs', isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'logs.html'));
});

app.get('/profile', isAuthenticated, (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'profile.html'));
});

app.get('/api/user', isAuthenticated, (req, res) => {
    res.json(req.session.user);
});

app.get('/api/login-history', isAuthenticated, async (req, res) => {
    try {
        const history = await LoginHistory.findAll({
            order: [['timestamp', 'DESC']]
        });
        res.json(history);
    } catch (error) {
        console.error('Ошибка при получении истории входа:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/users', isAuthenticated, async (req, res) => {
    const { role, position, gender, marital_status, search } = req.query;
    
    try {
        const whereConditions = {};
        const includeConditions = [];
        
        if (search) {
            whereConditions.username = { [Op.like]: `%${search}%` };
        }
        
        // Функция для добавления условий фильтрации
        const addFilter = (model, filterValue, modelName) => {
            if (filterValue) {
                includeConditions.push({
                    model: model,
                    attributes: ['name'],
                    where: { name: filterValue },
                    required: true
                });
            } else {
                includeConditions.push({
                    model: model,
                    attributes: ['name'],
                    required: false
                });
            }
        };
        
        addFilter(Role, role, 'Role');
        addFilter(Position, position, 'Position');
        addFilter(Gender, gender, 'Gender');
        addFilter(MaritalStatus, marital_status, 'MaritalStatus');
        
        const users = await User.findAll({
            attributes: ['id', 'username'],
            where: whereConditions,
            include: includeConditions
        });
        
        const result = users.map(user => {
            const plainUser = user.get({ plain: true });
            return {
                id: plainUser.id,
                username: plainUser.username,
                role: plainUser.Role ? plainUser.Role.name : null,
                position: plainUser.Position ? plainUser.Position.name : null,
                gender: plainUser.Gender ? plainUser.Gender.name : null,
                marital_status: plainUser.MaritalStatus ? plainUser.MaritalStatus.name : null
            };
        });
        
        res.json(result);
    } catch (error) {
        console.error('Ошибка при поиске пользователей:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/roles', async (req, res) => {
    try {
        const roles = await Role.findAll();
        res.json(roles);
    } catch (error) {
        console.error('Ошибка при получении ролей:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/positions', async (req, res) => {
    try {
        const positions = await Position.findAll();
        res.json(positions);
    } catch (error) {
        console.error('Ошибка при получении должностей:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/genders', async (req, res) => {
    try {
        const genders = await Gender.findAll();
        res.json(genders);
    } catch (error) {
        console.error('Ошибка при получении полов:', error);
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/marital_statuses', async (req, res) => {
    try {
        const maritalStatuses = await MaritalStatus.findAll();
        res.json(maritalStatuses);
    } catch (error) {
        console.error('Ошибка при получении семейных положений:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/edit-user/:id', isAuthenticated, async (req, res) => {
    const id = req.params.id;
    const { username, role_id, position_id, gender_id, marital_status_id } = req.body;
    
    console.log('Редактирование пользователя ID:', id, 'новые данные:', { username, role_id, position_id, gender_id, marital_status_id });

    try {
        // Проверяем, не занят ли username другим пользователем
        const existingUser = await User.findOne({
            where: {
                username: username,
                id: { [Op.ne]: id }
            }
        });

        if (existingUser) {
            return res.status(400).json({ error: 'Username taken' });
        }

        // Обновляем пользователя
        const [updatedRows] = await User.update({
            username: username,
            role_id: parseInt(role_id),
            position_id: parseInt(position_id),
            gender_id: parseInt(gender_id),
            marital_status_id: parseInt(marital_status_id)
        }, {
            where: { id: id }
        });

        if (updatedRows > 0) {
            console.log('Пользователь ID', id, 'успешно отредактирован');
            res.json({ success: true });
        } else {
            res.status(404).json({ error: 'Пользователь не найден' });
        }
    } catch (error) {
        console.error('Ошибка редактирования пользователя:', error);
        res.status(500).json({ error: error.message });
    }
});

app.delete('/delete-user/:id', isAuthenticated, async (req, res) => {
    const id = req.params.id;
    console.log('Удаление пользователя с ID:', id);

    try {
        // Используем транзакцию для гарантии атомарности
        const result = await sequelize.transaction(async (t) => {
            // Удаляем записи истории входа пользователя
            await LoginHistory.destroy({
                where: { user_id: id },
                transaction: t
            });

            // Удаляем самого пользователя
            const deletedRows = await User.destroy({
                where: { id: id },
                transaction: t
            });

            return deletedRows;
        });

        if (result > 0) {
            console.log('Пользователь ID', id, 'успешно удален');
            res.json({ success: true });
        } else {
            res.status(404).json({ error: 'Пользователь не найден' });
        }
    } catch (error) {
        console.error('Ошибка удаления пользователя:', error);
        res.status(500).json({ error: error.message });
    }
});

app.delete('/delete-role/:id', isAuthenticated, async (req, res) => {
    const id = req.params.id;

    try {
        // Сначала находим всех пользователей с этой ролью
        const usersWithRole = await User.findAll({ where: { role_id: id } });
        
        // Удаляем историю входа для всех пользователей с этой ролью
        for (const user of usersWithRole) {
            await LoginHistory.destroy({ where: { user_id: user.id } });
        }
        
        // Удаляем всех пользователей с этой ролью
        await User.destroy({ where: { role_id: id } });
        
        // Теперь удаляем саму роль
        const deletedRows = await Role.destroy({
            where: { id: id }
        });

        if (deletedRows > 0) {
            res.json({ success: true });
        } else {
            res.status(404).json({ error: 'Роль не найдена' });
        }
    } catch (error) {
        console.error('Ошибка удаления роли:', error);
        res.status(500).json({ error: error.message });
    }
});

app.post('/update-profile', isAuthenticated, async (req, res) => {
    const { username, password } = req.body;
    const currentUser = req.session.user;

    try {
        // Проверяем, не занят ли username другим пользователем
        const existingUser = await User.findOne({
            where: {
                username: username,
                id: { [Op.ne]: currentUser.id }
            }
        });

        if (existingUser) {
            return res.send(`<script>alert('Пользователь с таким именем уже существует'); window.location.href = '/profile';</script>`);
        }

        // Подготавливаем данные для обновления
        const updateData = { username: username };
        if (password && password.trim() !== '') {
            updateData.password = password;
        }

        // Обновляем пользователя
        const [updatedRows] = await User.update(updateData, {
            where: { id: currentUser.id }
        });

        if (updatedRows > 0) {
            // Обновляем данные в сессии
            req.session.user.username = username;
            
            // Обновляем username в истории входа
            await LoginHistory.update(
                { username: username },
                { where: { user_id: currentUser.id } }
            );
            
            res.redirect('/profile');
        } else {
            res.status(500).send('Ошибка обновления профиля');
        }
    } catch (error) {
        console.error('Ошибка обновления профиля:', error);
        res.status(500).send('Ошибка обновления профиля');
    }
});

// Тестовое соединение с базой данных
sequelize.authenticate()
    .then(() => {
        console.log('Подключение к SQLite базе данных установлено через Sequelize.');
        app.listen(PORT, () => {
            console.log(`Сервер запущен на http://localhost:${PORT}`);
        });
    })
    .catch(err => {
        console.error('Ошибка подключения к базе данных:', err.message);
    });

process.on('SIGINT', async () => {
    try {
        await sequelize.close();
        console.log('Закрытие соединения с базой данных.');
        process.exit(0);
    } catch (error) {
        console.error('Ошибка при закрытии соединения:', error);
        process.exit(1);
    }
});