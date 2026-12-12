const { pool } = require('../config/database');

async function obtener() {
    const [[totales], cursos, aulas] = await Promise.all([
        pool.query(
            `SELECT
                (SELECT COUNT(*) FROM usuarios WHERE rol = 'alumno') AS alumnos,
                (SELECT COUNT(*) FROM cursos) AS cursos,
                (SELECT COUNT(*) FROM docentes) AS docentes,
                (SELECT COUNT(*) FROM aulas) AS aulas,
                (SELECT COUNT(*) FROM matriculas WHERE estado = 'activa') AS matriculas_activas,
                (SELECT COUNT(*) FROM matriculas WHERE estado = 'cancelada') AS matriculas_canceladas`
        ),
        pool.query(
            `SELECT c.id_curso, c.nombre, c.plazas, c.estado,
                COUNT(m.id_matricula) AS matriculados,
                CAST(ROUND(COUNT(m.id_matricula) * 100 / c.plazas) AS UNSIGNED) AS ocupacion
            FROM cursos c
            LEFT JOIN matriculas m ON m.id_curso = c.id_curso AND m.estado = 'activa'
            GROUP BY c.id_curso
            ORDER BY matriculados DESC, c.nombre`
        ),
        pool.query(
            `SELECT * FROM (
                SELECT a.id_aula, a.nombre, a.capacidad, a.estado,
                    COUNT(c.id_curso) AS cursos,
                    CAST(COALESCE(SUM(c.matriculados), 0) AS UNSIGNED) AS matriculados,
                    CAST(ROUND(SUM(c.matriculados) * 100 / (a.capacidad * COUNT(c.id_curso))) AS UNSIGNED) AS ocupacion
                FROM aulas a
                LEFT JOIN (
                    SELECT cu.id_curso, cu.id_aula, COUNT(m.id_matricula) AS matriculados
                    FROM cursos cu
                    LEFT JOIN matriculas m ON m.id_curso = cu.id_curso AND m.estado = 'activa'
                    WHERE cu.estado = 'activo'
                    GROUP BY cu.id_curso
                ) c ON c.id_aula = a.id_aula
                GROUP BY a.id_aula
            ) aulas
            ORDER BY ocupacion IS NULL, ocupacion DESC, nombre`
        )
    ]);
    return { totales, cursos, aulas };
}

module.exports = { obtener };
