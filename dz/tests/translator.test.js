import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parse, SyntaxError } from '../src/parser.generated.js';
import { toToml } from '../src/toml.js';

function translate(source) {
  return toToml(parse(source));
}

test('переводит десятичные числа с разными знаками', () => {
  const source = 'var a := +001.50; var b := -3.2; var c := 0.0;';
  assert.equal(translate(source), 'a = +1.50\nb = -3.2\nc = 0.0\n');
});

test('экранирует кавычки, обратную косую черту и перенос в строке', () => {
  const source = 'var text := [[буквы "а"\\б\nв]]; var empty := [[]];';
  const expected = 'text = "буквы \\"а\\"\\\\б\\nв"\nempty = ""\n';
  assert.equal(translate(source), expected);
});

test('пропускает оба вида комментариев, в том числе внутри списка', () => {
  const source = [
    '* var ignored := 2.0;',
    '=begin',
    'var ignored := [[текст]];',
    '=cut',
    'var items := list(1.0, * второй элемент',
    '  =begin комментарий =cut [[* обычный текст]]);',
  ].join('\r\n');
  assert.equal(translate(source), 'items = [1.0, "* обычный текст"]\n');
});

test('переводит вложенные и пустые списки', () => {
  const source = 'var items := list(-2.0, list([[строка]], list()), list());';
  assert.equal(translate(source), 'items = [-2.0, ["строка", []], []]\n');
});

test('подставляет числа, строки и списки, в том числе внутри списка', () => {
  const source = [
    'var rate := 1.5;',
    'var name := [[пример]];',
    'var items := list(${rate}, list(${name}));',
    'var copy := ${items};',
  ].join('\n');
  const expected = [
    'rate = 1.5',
    'name = "пример"',
    'items = [1.5, ["пример"]]',
    'copy = [1.5, ["пример"]]',
    '',
  ].join('\n');
  assert.equal(translate(source), expected);
});

test('пустая конфигурация даёт пустой результат', () => {
  assert.equal(translate(' \n* только комментарий'), '');
});

const invalidInputs = [
  ['нет точки с запятой', 'var a := 1.0'],
  ['недопустимое имя', 'var A := 1.0;'],
  ['число без дробной части', 'var a := 1;'],
  ['строка не закрыта', 'var a := [[текст;'],
  ['нет запятой в списке', 'var a := list(list(1.0 2.0));'],
  ['список не закрыт', 'var a := list(1.0;'],
  ['ссылка не закрыта', 'var a := ${name;'],
  ['комментарий не закрыт', '=begin\nтекст'],
];

for (const [description, source] of invalidInputs) {
  test(`сообщает об ошибке синтаксиса, если ${description}`, () => {
    assert.throws(() => translate(source), SyntaxError);
  });
}

test('сообщает о неизвестной константе во вложенном списке', () => {
  const source = 'var a := list(list(${missing}));';
  assert.throws(() => translate(source), /«missing» ещё не объявлена/);
});

test('сообщает о повторном объявлении константы', () => {
  const source = 'var a := 1.0; var a := 2.0;';
  assert.throws(() => translate(source), /«a» уже объявлена/);
});
