const expect = require('expect.js')
const fixtures = require('./fixtures')
function test (what, t) {
  describe(what, () => {
    it('index', t(require('../')[what]))
    it('direct', t(require('../cjs/' + what)))
  })
}

test('po2js', (fn) => () => {
  const res = fn(fixtures.example.po)
  expect(res).to.eql(fixtures.example.js)
})

test('js2po', (fn) => () => {
  const res = fn(fixtures.example.js)
  expect(res).to.eql(fixtures.example.po)
})

test('js2i18next', (fn) => () => {
  const res = fn(fixtures.example.js)
  expect(res).to.eql(fixtures.example.jsi18next)
})
test('po2i18next', (fn) => () => {
  const res = fn(fixtures.example.po)
  expect(res).to.eql(fixtures.example.jsi18next)
  const res2 = fn(fixtures.example.poi18next)
  expect(res2).to.eql(fixtures.example.jsi18next)
})

describe('prototype pollution', () => {
  test('po2js', (fn) => () => {
    const unsafeCtx = ['__proto__', 'constructor', 'prototype']
    unsafeCtx.forEach((ctx) => {
      delete Object.prototype.gcPolluted
      delete Object.gcPolluted
      const res = fn(`msgctxt "${ctx}"\nmsgid "gcPolluted"\nmsgstr "polluted"\n`)
      expect({}.gcPolluted).to.be(undefined)
      expect(Object.prototype.gcPolluted).to.be(undefined)
      expect(Object.gcPolluted).to.be(undefined)
      expect(res.translations[ctx].gcPolluted.msgstr).to.eql(['polluted'])
      delete Object.prototype.gcPolluted
      delete Object.gcPolluted
    })
  })

  test('js2i18next', (fn) => () => {
    const unsafeIds = ['__proto__##gcPolluted', '__proto__', 'constructor##prototype##gcPolluted', 'a##constructor##gcPolluted']
    unsafeIds.forEach((id) => {
      delete Object.prototype.gcPolluted
      const res = fn({
        charset: 'utf-8',
        headers: { Language: 'en' },
        translations: { '': { [id]: { msgid: id, msgstr: ['polluted'] } } }
      })
      expect({}.gcPolluted).to.be(undefined)
      expect(Object.prototype.gcPolluted).to.be(undefined)
      expect(res.gcPolluted).to.be(undefined)
      delete Object.prototype.gcPolluted
    })
  })
})

// js2i18next steps only into objects of the result's own, and flatten (the i18next side of i18next2js) and i18next2js read
// and write own properties only: no name is magic but __proto__, which js2i18next leaves out
describe('keys named like built-in properties', () => {
  const entry = (id) => ({ msgid: id, msgstr: [`value of ${id}`] })
  const js = (...ids) => ({
    charset: 'utf-8',
    headers: { Language: 'en' },
    translations: { '': Object.fromEntries(ids.map((id) => [id, entry(id)])) }
  })
  const builtins = () => [Object.prototype, Object, Object.prototype.toString, Object.prototype.valueOf, Object.prototype.hasOwnProperty]
  const marked = (k) => /^gc|^plurals$/.test(k)
  const polluted = () => builtins().reduce((mem, o) => mem.concat(Object.getOwnPropertyNames(o).filter(marked)), [])
  afterEach(() => builtins().forEach((o) => Object.getOwnPropertyNames(o).filter(marked).forEach((k) => delete o[k])))

  test('js2i18next', (fn) => () => {
    const res = fn(js('constructor', 'prototype', 'toString', 'a##constructor##gcA', 'b##constructor##prototype##gcB', 'c##toString##gcC', 'valueOf##gcD', 'hasOwnProperty##gcE', 'isPrototypeOf##gcF'))
    expect(Object.keys(res)).to.eql(['constructor', 'prototype', 'toString', 'a', 'b', 'c', 'valueOf', 'hasOwnProperty', 'isPrototypeOf'])
    expect(res.constructor).to.be('value of constructor')
    expect(res.prototype).to.be('value of prototype')
    expect(res.toString).to.be('value of toString')
    expect(res.a.constructor.gcA).to.be('value of a##constructor##gcA')
    expect(res.b.constructor.prototype.gcB).to.be('value of b##constructor##prototype##gcB')
    expect(res.c.toString.gcC).to.be('value of c##toString##gcC')
    expect(res.valueOf.gcD).to.be('value of valueOf##gcD')
    expect(res.hasOwnProperty.gcE).to.be('value of hasOwnProperty##gcE')
    expect(res.isPrototypeOf.gcF).to.be('value of isPrototypeOf##gcF')

    const nested = fn(js('constructor##prototype##gcG', 'constructor##gcH'))
    expect(nested.constructor.prototype.gcG).to.be('value of constructor##prototype##gcG')
    expect(nested.constructor.gcH).to.be('value of constructor##gcH')

    // nothing is written onto a built-in, and a new object has its own
    expect(polluted()).to.eql([])
    expect({}.gcA).to.be(undefined)
    expect({}.constructor).to.be(Object)
    expect(Object.prototype.hasOwnProperty.call({}, 'constructor')).to.be(false)
  })

  test('js2i18next', (fn) => () => {
    const res = fn(js('__proto__', 'a##__proto__##gcI', '__proto__##gcJ', 'kept'))
    expect(Object.keys(res)).to.eql(['kept'])
    expect(polluted()).to.eql([])
    expect({}.gcI).to.be(undefined)
  })

  test('po2i18next', (fn) => () => {
    const po = [
      'msgid ""', 'msgstr ""', '"Content-Type: text/plain; charset=UTF-8\\n"', '',
      'msgid "constructor"', 'msgstr "a"', '',
      '#, fuzzy', 'msgid "x##constructor"', 'msgstr "b"', '',
      'msgid "toString##gcK"', 'msgstr "c"', '',
      'msgctxt "menu"', 'msgid "prototype"', 'msgstr "d"', '',
      'msgid "__proto__"', 'msgstr "never"', ''
    ].join('\n')
    const res = fn(po, { fuzzy: true, ctxSeparator: '\u0004' })
    expect(Object.keys(res.resources)).to.eql(['constructor', 'x', 'toString', 'prototype\u0004menu'])
    expect(res.resources.constructor).to.be('a')
    expect(res.resources.x.constructor).to.be('b')
    expect(res.resources.toString.gcK).to.be('c')
    expect(res.resources['prototype\u0004menu']).to.be('d')
    expect(res.fuzzy).to.eql(['x.constructor'])
    expect(polluted()).to.eql([])

    const plural = fn(['msgid ""', 'msgstr ""', '"Plural-Forms: nplurals=2; plural=(n != 1);\\n"', '', 'msgid "constructor"', 'msgid_plural "constructors"', 'msgstr[0] "one"', 'msgstr[1] "many"', ''].join('\n'), { persistMsgIdPlural: true })
    expect(plural).to.eql({ 'constructor|#|constructors': 'one', 'constructor|#|constructors_plural': 'many' })
  })

  // the other direction: a context named like a built-in is a context of its own. It was looked up in a plain object, so
  // __proto__ resolved to Object.prototype and its entries were written onto it
  test('i18next2js', (fn) => () => {
    ;['__proto__', 'constructor', 'prototype', 'toString', 'valueOf'].forEach((ctx) => {
      const res = fn('en', { [`gcA\u0004${ctx}`]: 'value', gcB: 'plain' }, { ctxSeparator: '\u0004', noDate: true })
      expect(Object.keys(res.translations)).to.eql([ctx, ''])
      expect(res.translations[ctx].gcA.msgctxt).to.be(ctx)
      expect(res.translations[ctx].gcA.msgstr).to.eql(['value'])
      expect(res.translations[''].gcB.msgstr).to.eql(['plain'])
      expect(polluted()).to.eql([])
      expect({}.gcA).to.be(undefined)
    })
  })

  // the plural forms of a key are grouped under its singular: for a key named like a built-in that was the built-in
  // (Object, Object.prototype.toString, Object.prototype for __proto__), and .plurals was written onto it
  test('i18next2js', (fn) => () => {
    ;[['constructor', {}], ['__proto__', {}], ['toString', {}], ['valueOf', { compatibilityJSON: 'v4' }]].forEach(([name, options]) => {
      const res = fn('en', { [`${name}_${options.compatibilityJSON ? 'other' : 'plural'}`]: 'many', [`${name}x`]: 'x' }, Object.assign({ noDate: true }, options))
      expect(Object.keys(res.translations[''])).to.contain(name)
      // an entry with a plural form only has no singular
      expect(res.translations[''][name].msgstr).to.contain('many')
      expect(polluted()).to.eql([])
      expect({}.plurals).to.be(undefined)
      expect(Object.plurals).to.be(undefined)
    })
  })

  test('i18next2js', (fn) => () => {
    // a key named __proto__ that JSON.parse hands over as an own property, and one that is also a nested key
    const res = fn('en', JSON.parse('{"__proto__": "own", "gcA": {"__proto__": "nested"}, "ok": "fine"}'), { noDate: true })
    expect(Object.keys(res.translations[''])).to.eql(['__proto__', 'gcA##__proto__', 'ok'])
    expect(Object.getOwnPropertyDescriptor(res.translations[''], '__proto__').value.msgstr).to.eql(['own'])
    expect(res.translations[''].ok.msgstr).to.eql(['fine'])
    expect(polluted()).to.eql([])

    // keys taken from the values (keyasareference) and a base file
    const reference = fn('en', { gcB: '__proto__', toString: 'constructor' }, { keyasareference: true, noDate: true })
    expect(Object.keys(reference.translations[''])).to.eql(['__proto__', 'constructor'])
    const base = fn('en', { other: 'x' }, { base: JSON.stringify({ constructor: 'y', other: 'z' }), noDate: true })
    expect(Object.keys(base.translations[''])).to.eql(['constructor', 'other'])
    expect(polluted()).to.eql([])
  })

  // the references of an entry are the keys of keyasareference: one named __proto__ was set as a prototype
  test('js2i18next', (fn) => () => {
    const table = js('title')
    table.translations[''].title.comments = { reference: '__proto__\nconstructor\ngcZ' }
    const res = fn(table, { keyasareference: true })
    expect(Object.keys(res)).to.eql(['constructor', 'gcZ'])
    expect(polluted()).to.eql([])
  })

  // a locale named like a built-in (a header Language: constructor, or the locale given to i18next2js) is an unknown
  // locale: the plural and CLDR tables were read on a plain object, which handed out the built-in and made the
  // converters throw (or pick the wrong plural suffixes)
  test('po2i18next', (fn) => () => {
    const po = (lang) => ['msgid ""', 'msgstr ""', '"Content-Type: text/plain; charset=UTF-8\\n"', `"Language: ${lang}\\n"`, '', 'msgid "one"', 'msgid_plural "many"', 'msgstr[0] "1"', 'msgstr[1] "n"', ''].join('\n')
    ;[{}, { compatibilityJSON: 'v4' }].forEach((options) => {
      const unknown = fn(po('zz'), options)
      ;['constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__'].forEach((lang) => {
        expect(fn(po(lang), options)).to.eql(unknown)
      })
    })
  })

  test('i18next2js', (fn) => () => {
    const body = { x_one: 'a', x_other: 'b' }
    ;[{}, { compatibilityJSON: 'v4' }].forEach((options) => {
      const unknown = fn('zz', body, Object.assign({ noDate: true }, options))
      ;['constructor', 'toString', 'valueOf', '__proto__'].forEach((locale) => {
        const res = fn(locale, body, Object.assign({ noDate: true }, options))
        expect(res.translations).to.eql(unknown.translations)
        expect(res.headers['plural-forms']).to.be(unknown.headers['plural-forms'])
      })
    })
  })

  // a text where a branch is needed: `a` and `a##b` kept the text and left out the key below it, `a` and `a##b##c` threw
  test('po2i18next', (fn) => () => {
    const po = (...entries) => ['msgid ""', 'msgstr ""', '"Content-Type: text/plain; charset=UTF-8\\n"', '', ...entries.map(([id, value]) => `msgid "${id}"\nmsgstr "${value}"\n`)].join('\n')
    expect(fn(po(['a', 'leaf'], ['a##b', 'two']))).to.eql({ a: 'leaf' })
    expect(fn(po(['a', 'leaf'], ['a##b##c', 'three'], ['d##e', 'kept']))).to.eql({ a: 'leaf', d: { e: 'kept' } })
    expect(fn(po(['a##b##c', 'three'], ['a', 'leaf']))).to.eql({ a: 'leaf' })
    expect(fn(po(['constructor', 'leaf'], ['constructor##prototype##gcM', 'three']))).to.eql({ constructor: 'leaf' })
    expect(polluted()).to.eql([])
  })

  it('round trips a context and a msgid named like a built-in through a .po file', () => {
    const conv = require('../')
    const options = { ctxSeparator: '\u0004', noDate: true }
    const json = { 'gcA\u0004__proto__': 'in __proto__', 'gcB\u0004constructor': 'in constructor', 'gcC\u0004toString': 'in toString', constructor: 'plain constructor', gcD: 'plain' }
    const po = conv.i18next2po('en', json, options)
    expect(po).to.contain('msgctxt "__proto__"\nmsgid "gcA"')
    expect(po).to.contain('msgctxt "constructor"\nmsgid "gcB"')
    expect(po).to.contain('msgid "constructor"\nmsgstr "plain constructor"')
    expect(polluted()).to.eql([])
    expect(conv.po2i18next(po, options)).to.eql(json)
    expect(polluted()).to.eql([])
  })
})

test('i18next2js', (fn) => () => {
  const res = fn('en-US', fixtures.example.jsi18next, {
    potCreationDate: new Date('2020-04-17T10:46:16.313Z'),
    poRevisionDate: new Date('2020-04-17T10:46:16.313Z')
  })
  expect(res).to.eql(fixtures.example.i18nextjs)
})

test('i18next2po', (fn) => () => {
  const res = fn('en-US', fixtures.example.jsi18next, {
    potCreationDate: new Date('2020-04-17T10:46:16.313Z'),
    poRevisionDate: new Date('2020-04-17T10:46:16.313Z')
  })
  expect(res).to.eql(fixtures.example.poi18next)
})

describe('i18nextOptions', () => {
  test('i18next2po', (fn) => () => {
    const res = fn('en-US', fixtures.example_persistMsgIdPlural.jsi18next, {
      project: 'locize',
      noDate: true,
      ctxSeparator: '_ is default but we set it to something that is never found!!!'
    })
    expect(res).to.eql(fixtures.example_persistMsgIdPlural.poi18next)
  })

  test('po2i18next', (fn) => () => {
    const res = fn(fixtures.example_persistMsgIdPlural.poi18next, { persistMsgIdPlural: true })
    expect(res).to.eql(fixtures.example_persistMsgIdPlural.jsi18next)
  })
})

describe('i18nextOptions (fallbackToMsgId)', () => {
  test('po2i18next', (fn) => () => {
    const res = fn(fixtures.example_fallbackMsgId.poi18next, {
      compatibilityJSON: 'v4',
      fallbackToMsgId: true
    })
    expect(res).to.eql(fixtures.example_fallbackMsgId.jsi18next)
  })
})

describe('i18next v4', () => {
  test('po2i18next', (fn) => () => {
    const res2 = fn(fixtures.example.poi18nextV4, {
      compatibilityJSON: 'v4'
    })
    expect(res2).to.eql(fixtures.example.jsi18nextV4)
  })

  test('i18next2po', (fn) => () => {
    const res = fn('en-US', fixtures.example.jsi18nextV4, {
      compatibilityJSON: 'v4',
      potCreationDate: new Date('2020-04-17T10:46:16.313Z'),
      poRevisionDate: new Date('2020-04-17T10:46:16.313Z')
    })
    expect(res).to.eql(fixtures.example.poi18nextV4)
  })

  describe('keyasareference', () => {
    test('i18next2po', (fn) => () => {
      const res = fn('en-US', fixtures.example.jsi18nextV4, {
        compatibilityJSON: 'v4',
        keyasareference: true,
        potCreationDate: new Date('2020-04-17T10:46:16.313Z'),
        poRevisionDate: new Date('2020-04-17T10:46:16.313Z')
      })
      expect(res).to.eql(fixtures.example.poi18nextV4_ref)
    })
  })
})

describe('Plural handling with empty msgid_plural', () => {
  test('po2i18next', (fn) => () => {
    const res = fn(fixtures.example_emptyMsgidPlural.po)
    expect(res).to.eql(fixtures.example_emptyMsgidPlural.jsi18next)
  })
})

describe('nested array of objects', () => {
  test('i18next2po', (fn) => () => {
    const res = fn('en-US', fixtures.example_nestedArray.jsi18next, {
      potCreationDate: new Date('2020-04-17T10:46:16.313Z'),
      poRevisionDate: new Date('2020-04-17T10:46:16.313Z')
    })
    expect(res).to.eql(fixtures.example_nestedArray.poi18next)
  })

  describe('i18next v4', () => {
    test('i18next2po', (fn) => () => {
      const res = fn('en-US', fixtures.example_nestedArray.jsi18next, {
        compatibilityJSON: 'v4',
        potCreationDate: new Date('2020-04-17T10:46:16.313Z'),
        poRevisionDate: new Date('2020-04-17T10:46:16.313Z')
      })
      expect(res).to.eql(fixtures.example_nestedArray.poi18next)
    })
  })
})

describe('fuzzy', () => {
  const conv = require('../')
  it('flags the given keys on the way out and reports them on the way in', () => {
    const po = conv.i18next2po('en', { greeting: 'hi', bye: 'bye', nested: { deep: 'deep' }, item_one: 'one item', item_other: 'items' }, { fuzzy: ['bye', 'nested.deep', 'item_one'], noDate: true, compatibilityJSON: 'v4' })
    expect(po).to.contain('#, fuzzy\nmsgid "bye"')
    expect(po).to.contain('#, fuzzy\nmsgid "nested##deep"') // nested keys use the ## msgid separator
    expect(po).to.contain('#, fuzzy\nmsgid "item"')
    expect(po).to.not.contain('#, fuzzy\nmsgid "greeting"')
    const { resources, fuzzy } = conv.po2i18next(po, { fuzzy: true, compatibilityJSON: 'v4' })
    expect(resources).to.eql({ greeting: 'hi', bye: 'bye', nested: { deep: 'deep' }, item_one: 'one item', item_other: 'items' })
    expect(fuzzy.sort()).to.eql(['bye', 'item_one', 'item_other', 'nested.deep'])
  })
  it('accepts a Set and a function, and returns plain resources without the option', () => {
    const poSet = conv.i18next2po('en', { a: 'A', b: 'B' }, { fuzzy: new Set(['a']), noDate: true })
    expect(poSet).to.contain('#, fuzzy\nmsgid "a"')
    const poFn = conv.i18next2po('en', { a: 'A', b: 'B' }, { fuzzy: (k) => k === 'b', noDate: true })
    expect(poFn).to.contain('#, fuzzy\nmsgid "b"')
    expect(conv.po2i18next(poFn)).to.eql({ a: 'A', b: 'B' })
  })
})

describe('msgctxt with a separator that ordinary text never contains', () => {
  const conv = require('../')
  // U+0004 joins msgid and msgctxt, as gettext does in .mo files: entries that differ only by
  // their context stay apart, plurals and "#, fuzzy" included, and come back as they were
  const po = [
    'msgid ""', 'msgstr ""', '"Content-Type: text/plain; charset=UTF-8\\n"', '"Plural-Forms: nplurals=2; plural=(n != 1);\\n"', '',
    'msgctxt "menu"', 'msgid "Open"', 'msgstr "Öffnen"', '',
    'msgid "Open"', 'msgstr "Öffnen (ohne)"', '',
    'msgctxt "cart"', 'msgid "One item"', 'msgid_plural "{{count}} items"', 'msgstr[0] "Ein Artikel"', 'msgstr[1] "{{count}} Artikel"', '',
    'msgctxt "list"', 'msgid "One item"', 'msgid_plural "{{count}} items"', 'msgstr[0] "Ein Eintrag"', 'msgstr[1] "{{count}} Einträge"', '',
    '#, fuzzy', 'msgctxt "door state"', 'msgid "Open"', 'msgstr "Offen"', ''
  ].join('\n')
  const opt = { ctxSeparator: '\u0004', persistMsgIdPlural: true, fuzzy: true }

  it('keeps every entry apart and round-trips', () => {
    const { resources, fuzzy } = conv.po2i18next(po, opt)
    expect(resources).to.eql({
      Open: 'Öffnen (ohne)',
      'Open\u0004menu': 'Öffnen',
      'Open\u0004door state': 'Offen',
      'One item|#|{{count}} items\u0004cart': 'Ein Artikel',
      'One item|#|{{count}} items\u0004cart_plural': '{{count}} Artikel',
      'One item|#|{{count}} items\u0004list': 'Ein Eintrag',
      'One item|#|{{count}} items\u0004list_plural': '{{count}} Einträge'
    })
    expect(fuzzy).to.eql(['Open\u0004door state'])
    const back = conv.i18next2po('de', resources, { ...opt, noDate: true, fuzzy })
    expect(back).to.contain('msgctxt "cart"\nmsgid "One item"\nmsgid_plural "{{count}} items"\nmsgstr[0] "Ein Artikel"')
    expect(back).to.contain('msgctxt "list"\nmsgid "One item"\nmsgid_plural "{{count}} items"\nmsgstr[0] "Ein Eintrag"')
    expect(back).to.contain('#, fuzzy\nmsgctxt "door state"\nmsgid "Open"\nmsgstr "Offen"')
    expect(conv.po2i18next(back, opt).resources).to.eql(resources)
  })

  it('still drops the context with ignoreCtx', () => {
    expect(Object.keys(conv.po2i18next(po, { ...opt, ignoreCtx: true }).resources)).to.eql(['Open', 'One item|#|{{count}} items', 'One item|#|{{count}} items_plural'])
  })
})

describe('the charset check of a Buffer', () => {
  const po2js = require('../cjs/po2js')
  const header = (charset) => `msgid ""\nmsgstr ""\n"Content-Type: text/plain; charset=${charset}\\n"\n`

  it('takes linear time on many empty lines (GHSA-m7h9-48qf-35rm)', () => {
    // 200,000 empty lines took about 15 seconds, before the first msgid and after the only one
    const start = Date.now()
    po2js(Buffer.from('\n'.repeat(200000)))
    po2js(Buffer.from(header('utf-8') + '\n'.repeat(200000)))
    expect(Date.now() - start).to.be.below(2000)
  })

  it('reads the charset of the header', () => {
    const entry = '\nmsgid "a"\nmsgstr "é"\n'
    for (const before of ['', '# comment\n', '\n\n\n\n\n\n\n\n', '# comment\n\n\n\n\n\n\n\n', '          ', '\uFEFF']) {
      const res = po2js(Buffer.from(before + header('UTF-8') + entry))
      expect(res.charset).to.be('utf-8')
      expect(res.translations[''].a.msgstr).to.eql(['é'])
      expect(po2js(Buffer.from(before + header('windows-1251') + entry)).charset).to.be('windows-1251')
      // a file with nothing but the header
      expect(po2js(Buffer.from(before + header('windows-1251'))).charset).to.be('windows-1251')
    }
  })
})
