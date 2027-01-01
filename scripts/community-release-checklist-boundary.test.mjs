import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'

const root = new URL('../', import.meta.url)
const sha256 = value => createHash('sha256').update(value).digest('hex')
// A NOTICE cell escapes its pipe; split only on unescaped pipes.
const cells = line => line.trim().split(/(?<!\\)\|/).slice(1, -1)
  .map(cell => cell.trim().replace(/^`(.*)`$/, '$1').replaceAll('\\|', '|'))
// C and D were applied in full on staging (2026-12-12T00:24:29Z; ledger C 20261212002425,
// D 20261212002426) and production (run started 01:35Z the same day; ledger C 20261212013505,
// D 20261212013507). E and F were applied in full on staging (E 2026-12-18T01:30:27Z, ledger
// 20261218013025; F 01:30:34Z, ledger 20261218013032) and production (E 03:51:24Z, ledger
// 20261218035121; F 03:51:33Z, ledger 20261218035131). A later release section takes every
// migration after F.
const RELEASED_THROUGH = '20261216144317'
// The campus checks release (C, then D) ends here.
const CAMPUS_THROUGH = '20261207155104'
const E_THROUGH = '20261216021530'
// The P3+P4 release, applied to staging and production on 2026-11-26 (D-61 item 0), ends here.
const P3P4_THROUGH = '20261125004742'
const RELEASED = [
  '20261120100354_community_watch_save_activity.sql',
  '20261120122054_community_events.sql',
  '20261122035253_community_member_events.sql',
  '20261123201501_community_event_sync.sql',
  '20261125004742_community_event_sync_cap.sql',
]
const MEMBER = 'VERIFY_20261122035253_community_member_events.sql'
const REPLY = 'VERIFY_reply_notice_switch.sql'
const CAP = 'VERIFY_20261125004742_community_event_sync_cap.sql'
const VERIFY_D = 'VERIFY_20261207155104_community_campus_manual.sql'
// What the campus checks release sends, pinned when it was reviewed: [file SHA-256, sent SQL SHA-256].
const FROZEN = {
  '20261230202314_everyday_words.sql': ['1decacd6a2d18e208e80dc890c3f8141e0b1a7ae7895399be9537dc508edb5aa', '026fa29d9a36346eeb67a4ddd2191d7a44b3fdfd9a9dd73ae0b14fb5cccf4afb'],
  'PRECHECK_20261230202314_everyday_words.sql': ['7c58d0eb6adeb10da1d535b95d9fd41496012a9800b8e2837c7627bed91eba47', '7aa743b9c74d002793ec50aef9024b72a0d20e692637208a1de81f0e5decaca3'],
  'VERIFY_20261230202314_everyday_words.sql': ['97eb517def712196eb2e906de2bef8a24f168e6dac6a2fd4e4906b12f0c860e6', '04ca73c1e99c6a0f5b9814cdcda6ba6a1d1ff5b632c3ac08abc34da13b7cf8f5'],
  '20261127175345_community_campus_checks.sql': ['37ca561a5cc6cb3919e4c11927bd1bfbbfb5005b8fac29b972c0ede7ef7f1eaf', 'dbec0a07fad8488cb3a936167231ec1de6b47ac80b7199e5e4b9cf3f6faa210f'],
  'PRECHECK_20261127175345_community_campus_checks.sql': ['e43023540f17560e8aac8631fcf9fd04c5fa937da61b8e64b62b1e07af088980', '0499e25c2a7acba04fd432eb92cb04c48289641b030a13a76d8bae6d9cfb6807'],
  'VERIFY_20261127175345_community_campus_checks.sql': ['d75d5626aa6e9e99b671eb27ad00563cd2c9a875ae1ffb6090189f5d0637b90a', '3e1b39ff1c5af949536ccad84d8ebe693438b1d2ddd57f2c846a25f1449f5e45'],
  '20261207155104_community_campus_manual.sql': ['05adc27e514e7e3c2e9ecc08ff08a1f9b9627b81c4fdf9551b60891e09cf73ed', '3f89d36e9a2cafc827ddb461cf974e5400f3e6105784a968eba0b6944e155fb8'],
  'PRECHECK_20261207155104_community_campus_manual.sql': ['a199844166e31fb61405cd947da52e2ddf67b041bf1294a201408526fcb5a861', '3acbbb4fbc860ec21b4435c5c2bd352f0a4f6cbb2116b684fc82144d63bd0375'],
  'VERIFY_20261207155104_community_campus_manual.sql': ['2ef9161b8348bda5484bdd48772d119ef9b1ddbe192e038712b7b1c12a3356f8', 'f8c9f71c9fc8a9f93f8f89ee1b75ebe351898d670249641b9a0c4219a736e528'],
  '20261216021530_community_member_invisible.sql': ['0725e39b954ce44526f33b943f753193bb01c71a5716cc8eb59f0f9d6b34ff83', '1151197c77f3d1d7731276115cb3b5f89b28f54e54d33ca110f6d4d5705c2be1'],
  'PRECHECK_20261216021530_community_member_invisible.sql': ['3d58b9d675f43bd366011b8f3364cbb36d5bde3ca5985d3460916f649b074c86', '2c70523f94b5591fa63aee829d5a47a714aeb0bb7bfc40c0ec5357f336f7ec8b'],
  'VERIFY_20261216021530_community_member_invisible.sql': ['886ff8d4d56356abb40447c7de8fed5b4ede6363e2e8e5ada924bf7771898633', '8719840ecb52e9e103820b4f109b2d6430090bef51247e5c5a1376d2a95e5834'],
  '20261216144317_community_public_content_invisible.sql': ['7ac8b2b6e79240e47a992bb1fddb6b56d9148505d426da5e4d1b856ebb90cbec', 'fa66ad313f2d6e2454345e6217992f2f6bef9dca2a899c9232eb67eea51149cc'],
  'PRECHECK_20261216144317_community_public_content_invisible.sql': ['6a0fbecce96732b575193cd3ba2ff34430406dacf47659d9644019c48dfd020d', 'eb394ca16b8990254683dc8059273d71ea17ad7e3380007ddccdb2fb74401cac'],
  'VERIFY_20261216144317_community_public_content_invisible.sql': ['a900d827d82b5c1c232687316cfefafebbfef3321349b003546e452f80c76f15', '4150a33cd82f46038bb04c3b1e03beb15611a27fd0e0b95cc25b45b0c2fd5e87'],
  '20261222180810_community_reply_survives_parent.sql': ['f2ea5a2e29e7503e29bad0f3829b6c4960d5a8336dc02c1d98b46a449cf05ab2', '70fd37b3358f46f34df6a9c478c8b35cbe56c2dbd5ed0b60877fb782b1f1efaa'],
  'PRECHECK_20261222180810_community_reply_survives_parent.sql': ['9455e0b17accda299c8c868ad197831caac528f62679f26aa6b50642ab18c930', 'da9768cf97855faad8f150c53e33aa6fdb2679ca58292a348778c337949dbdf8'],
  'VERIFY_20261222180810_community_reply_survives_parent.sql': ['ff47cd6404973217b5d858dee8d132db42a6df26611bd79b850967d391048b47', 'e33a1e45c4ded6e5729e7fe06dc9e43e7367669269619cdf4b8ab5aad656f5d1'],
  '20261222182610_listing_sold_without_buyer.sql': ['bf247cf2e051a61bda7572f7b2ddfa6be6de1eb0118e83f1fb3ac7f1f0d7a547', '31cb8f2943fef52ba66b0953b2629e865a134c438809c9738c4b5949f135c5b0'],
  'PRECHECK_20261222182610_listing_sold_without_buyer.sql': ['ae4a27ef8f8e9beab57e415b388f769c7d029cf448d891583681eef14555b6ce', '78f4ef7ecd433d5c2408ab4c8adb3aa9389cb80482e96b87fab95b8e185d125e'],
  'VERIFY_20261222182610_listing_sold_without_buyer.sql': ['c2cd3f6a95749ff84681645dd36a25c45fe29d238bcccb66980e96b84d849e7d', '194524e7221d907a1d7acb1e78e0755f2b8af01918a0f82b078ff370a1ac86e1'],
  '20261223014705_moderation_latin_word_start.sql': ['83171d4a1e435df048c462ff5e9d702638a2585764aca70873e6fcacb3065ce9', '395c70dc2a4618c257079ddc330f3b9d1b64c52d3173b2cedef9c12cfb4112dd'],
  'PRECHECK_20261223014705_moderation_latin_word_start.sql': ['2499e23d6e611722c4e92da9beaa1fff367446a39282f6daf71a8dede10ded7d', '18a06e067e75e59c6e245a97560eba05bdfa0ce94d6290477a621482a6b35012'],
  'VERIFY_20261223014705_moderation_latin_word_start.sql': ['c7b5fdd7aed39023edf24c6c52215e0b36b20886dbb71ee0835a8eeca1ffbf5a', '53187b830d84d58c319b4d6b82cf8bcca8ba57776da3b1757054cf33c105f585'],
  '20261223014707_block_boundary_allows_closing.sql': ['86d167fe477009f09c0bbf01b62c699811c5b52e80b64f53ddbba379c3fef824', '5b282745bef00bad421a382a450e7aceeb64250b3114abe8c24f44e4a5657ce6'],
  'PRECHECK_20261223014707_block_boundary_allows_closing.sql': ['4977627cdcf37467b551c4f64df8b00b811c9c84750d01693b06a513e0d90f1e', '2b823d6a3efc5856e364ed2c247bfef2f66ddb74f4eb05a31ca49752f05051e5'],
  'VERIFY_20261223014707_block_boundary_allows_closing.sql': ['b0c980fa1e439c6ccb04d090264e55ec45dd06efc193e369f23025446d33cab3', '9c46d0517f4fc7763b0be3c54c09c2b006b6522441e84b48cc9b68a59806aba5'],
  '20261223073549_write_retries_and_meetup_followups.sql': ['473432d2f61d3c8479e5bc9f8832b3c1b0270fe9bfd3e4a5700ff30a0c4cba67', 'cacc2496e4727f03f974317a04216236a58739c3064197b67504b67201152b05'],
  'PRECHECK_20261223073549_write_retries_and_meetup_followups.sql': ['ce108e5c1aeafe1e2154591c8c16eb6b1d563ca09bc49dac9c17831cef2a209a', 'ff7afb9a62731ae1b8181a798dd16b91d977e8921be8ffc6caff7bb8e9981baa'],
  'VERIFY_20261223073549_write_retries_and_meetup_followups.sql': ['93b1eb9f76bbe9f51678ac734f1737ea21cca5f356489ae602cfee8aaf7588d5', 'd8469df2b7b8e6b0f15494fe6da861c3804dfd98fa216eb5aff41721590c479f'],
  '20261223172050_post_translation_server_owned.sql': ['599d84af8f0b31bdd8bd4a1b0bed439f3fe9adfcf12e21b402bb6916929854a4', 'e23418c606858df6e7132dfb7c4b6384b9fc7c1e6a1b95a76f7a49c7cf2432af'],
  'PRECHECK_20261223172050_post_translation_server_owned.sql': ['c10ec566d6ec036c35448922a5c4b9f18138c1186303a555dd561cc0cc80c30f', '0c932ead8c04cd0f91b389c4d50a01893c7a7690a51c23b3eec11a970f77037c'],
  'VERIFY_20261223172050_post_translation_server_owned.sql': ['bfec3c8e92e1353116fa2703a870a04b3a7f74557dfc2d7a388120cb0d1ec810', 'aa00b75b155b7440468417bfaece288a21ed13338f9ccf64dc306e1eb34be537'],
  'REGRESSION_20261223172050_post_translation_server_owned.sql': ['b0593ed59bbfebdb5141699bbcc0b2fbf756b17eda55fce91ef38b20d43a8d77', 'fb9a334779888c57e1f1ef031d040f1035d0d4bd7464cc5042972ac9ee56758b'],
  '20261223172052_write_limits_and_moderation.sql': ['6f75b5f894f27071e80bf60fdc75a2bd7c34aff041337f0ff6f6635be68e7af2', '913c579037eea686dd768c0b177cf46d7afb1eeca1282de476f10100d5fc4706'],
  'PRECHECK_20261223172052_write_limits_and_moderation.sql': ['ac00deefbe99a97abf56c788558368cfb8973a92dc77f48f210a43a8ac821be7', '15895456f5cddc3a31cc49dd590ebda536098e80b7cad4c97dc64baf389780b3'],
  'VERIFY_20261223172052_write_limits_and_moderation.sql': ['6c6b0300f347c9c531a3af7777c497a6e3d4b7c612d418142cd5ed689711c4b5', '566d4ecce888d310e78f8cd4071874c0b33bf79aa8072b61fac6974c654ae210'],
  'REGRESSION_20261223172052_write_limits_and_moderation.sql': ['f7561c7521114d7cb17b93785d946188481063fa348ecdba28cf8f57011267df', '543526beb37ca58359abb032790e22aa678d8fcd454408d80fc7444c04825e46'],
  '20261224165903_email_reminder_switch.sql': ['e1522ad61a8889e7f438d2763404a8549658386f55d009d52f97797f020f984d', '3673b429135a46ac429fee723cd94bd6f506ee5135ff547146cf0447796aab04'],
  'PRECHECK_20261224165903_email_reminder_switch.sql': ['687466096e33c1c900130b1e7a4834097724b18e73a8fe6e62ac671cd3680d00', '1da0b433a8d9a40c93f2777146b7a2ff60d5253de15f245a8e0844596f4e9431'],
  'VERIFY_20261224165903_email_reminder_switch.sql': ['3532b9828c75a57486d25b28206ee64c00878f38ebbfd68a41827c11baea90c0', 'eb2cb2f7746572b896c21e8cf65bc6075a1747c31b83716a583abe5f23748ac4'],
  'REGRESSION_20261224165903_email_reminder_switch.sql': ['b7d6564fafdee13ceed872574e6fe3cfa43ed0d8196d990748f75bcf39775b81', '829aa8df3909bf49121d1b4197e3a0a43fcfd355c328e3cdd164e2ad3c0ac3c7'],
  '20261229171725_saved_search_ride_route.sql': ['288e0b8722514865db2da2c2447e6cbaf5c6c84ad7c1d8b429e85753ec24f696', '0eaea0e0ff86d4ac7982d5ce8e05070d15ac475245e31139b90dce3c89daeff8'],
  'PRECHECK_20261229171725_saved_search_ride_route.sql': ['5d65fc257d0b923ce332669e13f4097224a1fec2f894f9ba1bce4b99d10150ca', 'd05629580487b1d847beea85cb6f760fcbc4d1df954729680d2f576b7f59a4d5'],
  'VERIFY_20261229171725_saved_search_ride_route.sql': ['4745bf8b8cc8511e86f1fb17a2aa76843acdafee3bd1e68b9b2a4ff637fc7fa7', '79b963d6b286c2697998d99d4bfcf37eaf0cb04c2b02ec9ad6f3c7b61fd3d33f'],
  'REGRESSION_20261229171725_saved_search_ride_route.sql': ['b3e1326e3f28acea3cb0747401df9b87ff5dafdccbd7bf025526a8864bbbce0f', 'f04497c9160da5e04faf6fcd0d5cd5997b21f2a1bde9d4ff78dd9622716517ed'],
  '20270101010000_undo_sale_and_unarchive.sql': ['642e79d87b1b10551827f7ad11c3579831b69bed5fd916382cc8905d2a5b1a64', '2871c3258f5da6bb60fb9ccbbf93c5c3f0b3aff22ca17a20dc49b18d280a9b67'],
  'PRECHECK_20270101010000_undo_sale_and_unarchive.sql': ['88bcf3dac79b1cfd22f84299eda2b6d49e86693a43934ce8a29cca00642e787c', '57afe53f7365f29e0fdc969d72b58a30b54ce42c6a5d4713e905746b562bdba6'],
  'VERIFY_20270101010000_undo_sale_and_unarchive.sql': ['1c79469c6bb5aab6a605c0c981f577c31a0bba57a847b67b2555f52cf838ad27', '5cb1606d480196b707d7fadb374a9949d7770235c706e275e9cf4d88210c7f96'],
  'REGRESSION_20270101010000_undo_sale_and_unarchive.sql': ['e678f1d70cbf7973fe8d975c3706c91881b3efc1503e113c64a5a775ed544349', '176d08d4634530476e05a2abf1cd434897f4c45c41e4a04c2936aced7542d81e'],
  '20270101020000_edit_my_topic.sql': ['a107be0ae35ffafa3265ee63400700e9ef42b7a70645adc6efa59523d2914e15', '230baba39cf4c918e868a70f3026feca587b7f3e85189a5ca5bcc7ea2ae6ec4d'],
  'PRECHECK_20270101020000_edit_my_topic.sql': ['77f2584b6643d01e531070b48428a265c60c0b6e3f3d63b51af55669a0b00306', '846393915c6d87739707fb69fbc38008c0346123bb8f98edd861f76f69578898'],
  'VERIFY_20270101020000_edit_my_topic.sql': ['a8ed71b6a6d9dc9b1067c68b0a490f3a9b8be94248c8805628959550075a3f26', 'b0441d77f53fd0665f405aba13f47e1c1630022e53cfc282d80e8755b0e89acb'],
  'REGRESSION_20270101020000_edit_my_topic.sql': ['c0bf7477ce8d2ec711190375900b068991362b1991696dc1c451d3d3dca986db', '35379cfe3c665b783a275c62f65a1114e305a5530e50dbc8066d3a028c42565d'],
  '20270101030000_everyday_phrases.sql': ['ddec218975b7273949dbe75c309918957e9a6293199d38d585d1255ce6063c48', 'a1b594402873f97911baa3b45222f6e703fe594492bce047b1212d38c78f2f37'],
  'PRECHECK_20270101030000_everyday_phrases.sql': ['60efe235633623c5a242822de5a42eaad42696b08250a5a68e6efb1ff315d208', 'a5d8e66555054d429f952afe4db0ba279afbeb14e6f389c369c58b6ab622cfc2'],
  'VERIFY_20270101030000_everyday_phrases.sql': ['280b5081e1a1e7534c421bb74050cfe6e98f41075782fb0debfb534b353cf54b', '22b34ccedfb71c6b37fd59c9ad3b2a313a638e0912232470b729d299366cec58'],
  'REGRESSION_20270101030000_everyday_phrases.sql': ['7d0560d56611c58286a43318d9c1379e57b7da5d55ea25752c4efd2382f82865', 'ed804750f914344b99c4ae99d525ab68bdfedeb206f61e200c9c3f0db01eb76b'],
  [CAP]: ['9100124c52d6c9524b4a28ce24a9bf7b67f0dfc460f8e5f458fc2c4729b36f5d', 'f73ce24d57fc8fa638e82ef66de6efe21e163883afa0e51bbfcc95032851d1e7'],
  [MEMBER]: ['ad6068460143fac194a4e7438e6882a76d4562c3281b8d3e8e088867cef9b223', '3b0a2f6ce4d6ec7314f8edd81d0b4429cf2be58a1e2b145b5e36acc9057e2566'],
  [REPLY]: ['5b07b7308f7c825273af387ad15749eac8fc98947730a4bbeb0d67e5e88caa82', '201b50abd79e145736d32e2ff3682da2d61578f1fca129ef4c80208b5d8c6ebe'],
}

function sectionOf(source, heading) {
  const start = source.indexOf(heading + '\n')
  return start < 0 ? null : source.slice(start + heading.length + 1).split(/\n#{2,3} /)[0]
}

async function migrationFiles() {
  return (await readdir(new URL('supabase/migrations/', root))).filter(file => /^\d{14}_.+\.sql$/.test(file)).sort()
}

// One release section: its bytes, directive and step tables, the stated order
// and the first errors of the VERIFY files it supersedes.
async function checkRelease(source, { heading, files, rechecks, suffix, firstErrors, deep = true, hashed = false, switches = {} }) {
  const section = sectionOf(source, heading)
  assert.ok(section !== null, heading + ' must exist and list ' + files.join(', '))
  const tables = section.split(/\n\s*\n/).filter(block => block.startsWith('|'))
  assert.ok(tables.length >= (deep ? 3 : 2), heading + ': bytes, directives and steps must be tabulated')
  const migrationLines = tables[0].split('\n')
  assert.deepEqual(cells(migrationLines[0]),
    ['Migration file', 'File SHA-256', 'BEGIN line', 'COMMIT line', 'Sent SQL SHA-256'])
  const migrations = migrationLines.slice(2).map(cells)
  assert.deepEqual(migrations.map(row => row[0]), files, heading + ': every migration, once, in timestamp order')
  for (let index = 1; index < files.length; index++) {
    assert.ok(files[index - 1].slice(0, 14) < files[index].slice(0, 14), heading + ': migration timestamps must increase strictly')
  }
  for (const row of migrations) {
    assert.equal(row.length, 5)
    const [file, expectedHash, expectedBegin, expectedCommit, expectedPayloadHash] = row
    const bytes = await readFile(new URL('supabase/migrations/' + file, root))
    assert.equal(sha256(bytes), expectedHash, file + ': file hash')
    const lines = bytes.toString('utf8').split('\n')
    const begin = lines.flatMap((line, index) => line === 'BEGIN;' ? [index + 1] : [])
    const commit = lines.flatMap((line, index) => line === 'COMMIT;' ? [index + 1] : [])
    assert.equal(begin.length, 1, file + ': exactly one top-level BEGIN')
    assert.equal(commit.length, 1, file + ': exactly one top-level COMMIT')
    assert.equal(String(begin[0]), expectedBegin, file + ': BEGIN line')
    assert.equal(String(commit[0]), expectedCommit, file + ': COMMIT line')
    const payload = lines.filter((_, index) => index + 1 !== begin[0] && index + 1 !== commit[0]).join('\n')
    assert.equal(sha256(payload), expectedPayloadHash, file + ': sent SQL hash')
    if (hashed && FROZEN[file]) assert.deepEqual([expectedHash, expectedPayloadHash], FROZEN[file], file + ': frozen hashes')
  }

  const operationLines = tables[1].split('\n')
  assert.deepEqual(cells(operationLines[0]), hashed
    ? ['PRECHECK or VERIFY file', 'Remove line', 'File SHA-256', 'Sent SQL SHA-256']
    : ['PRECHECK or VERIFY file', 'Remove line'])
  const operations = operationLines.slice(2).map(cells)
  const own = files.flatMap(file => ['PRECHECK_' + file, 'VERIFY_' + file])
  assert.deepEqual(operations.map(row => row[0]), own.concat(rechecks.filter(file => !own.includes(file))),
    heading + ': every migration needs its own PRECHECK and VERIFY, followed by the rechecks')
  for (const row of operations) {
    assert.equal(row.length, hashed ? 4 : 2)
    const [file, position, expectedHash, expectedPayloadHash] = row
    const bytes = await readFile(new URL('supabase/_ops/' + file, root))
    const lines = bytes.toString('utf8').split('\n')
    const directives = lines.flatMap((line, index) => line === '\\set ON_ERROR_STOP on' ? [index + 1] : [])
    assert.equal(directives.length, 1, file + ': exactly one client directive')
    assert.equal(String(directives[0]), position, file + ': directive line')
    assert.equal(lines[Number(position) - 1], '\\set ON_ERROR_STOP on', file)
    if (!hashed) continue
    assert.equal(sha256(bytes), expectedHash, file + ': file hash')
    assert.equal(sha256(lines.filter((_, index) => index + 1 !== Number(position)).join('\n')), expectedPayloadHash,
      file + ': sent SQL hash')
    if (FROZEN[file]) assert.deepEqual([expectedHash, expectedPayloadHash], FROZEN[file], file + ': frozen hashes')
  }
  if (!deep) return { section, tables, steps: [] }

  const stepLines = tables[2].split('\n')
  assert.deepEqual(cells(stepLines[0]), ['Step', 'Operation', 'File', 'Expected NOTICE'])
  const steps = stepLines.slice(2).map(cells)
  assert.deepEqual(steps.map(row => row[0]), steps.map((_, index) => String(index + 1)), heading + ': steps are numbered 1..N')
  assert.deepEqual(steps.map(row => [row[1], row[2]]), files
    .flatMap(file => [['PRECHECK', 'PRECHECK_' + file], ['APPLY', file], ['VERIFY', 'VERIFY_' + file]])
    .concat(rechecks.map(file => ['VERIFY', file])),
  heading + ': each migration is prechecked, applied and verified in timestamp order, then the rechecks run')
  for (const [, operation, file, notice] of steps) {
    if (operation === 'APPLY') { assert.equal(notice, 'none', file); continue }
    const sql = await readFile(new URL('supabase/_ops/' + file, root), 'utf8')
    const raised = [...sql.matchAll(/RAISE NOTICE '([^']+)'/g)].map(match => match[1].replace('%', switches[file] ?? 'f'))
    assert.deepEqual(raised, notice === 'none' ? [] : [notice], file + ': expected NOTICE')
  }
  assert.ok(section.replace(/\s+/g, ' ').includes('The order is ' + files.map(file => '`' + file.slice(0, 14) + '`').join(' → ') + suffix),
    heading + ': the prose order names every migration in timestamp order')

  const found = [...section.matchAll(/^- After `?(\d{14}|B)`?, VERIFY_(\d{14}):\n {2}`([^`]+)`\.$/gm)]
  assert.deepEqual(found.map(match => [match[1], match[2]]), firstErrors, heading + ': superseded VERIFY first errors')
  for (const [, after, verified, error] of found) {
    const replacing = after === 'B' ? files.at(-1) : files.find(file => file.startsWith(after))
    const run = (await migrationFiles()).find(file => file.startsWith(verified))
    const [prefix, signature, md5] = error.split(':')
    const runSql = await readFile(new URL('supabase/_ops/VERIFY_' + run, root), 'utf8')
    const replacingSql = await readFile(new URL('supabase/_ops/VERIFY_' + replacing, root), 'utf8')
    assert.ok(runSql.includes(`RAISE EXCEPTION '${prefix}:`), error + ': prefix raised by the superseded VERIFY')
    assert.ok(runSql.includes(`'${signature}'`), error + ': signature checked by the superseded VERIFY')
    assert.match(md5, /^[0-9a-f]{32}$/)
    assert.ok(replacingSql.includes(`'${md5}'`), error + ': md5 is what the replacing VERIFY pins')
  }
  return { section, tables, steps }
}

test('the applied P3+P4 release keeps its five migrations and its hosted SQL bytes', async () => {
  const files = await migrationFiles()
  assert.deepEqual(files.filter(file => file.slice(0, 14) > '20261114015420' && file.slice(0, 14) <= P3P4_THROUGH), RELEASED,
    'the applied release section is closed; a new migration belongs to a later section')
  await checkRelease(await readFile(new URL('RUNBOOK.md', root), 'utf8'), {
    heading: '### Community P3+P4 release', files: RELEASED, rechecks: [MEMBER, REPLY], suffix: ' (B).',
    firstErrors: [['20261120122054', '20261120100354'], ['20261122035253', '20261120122054'], ['B', '20261123201501']],
  })
})

test('the released campus checks section keeps C, D and their sent bytes', async () => {
  const files = ['20261127175345_community_campus_checks.sql', '20261207155104_community_campus_manual.sql']
  assert.deepEqual((await migrationFiles()).filter(file => file.slice(0, 14) > P3P4_THROUGH && file.slice(0, 14) <= CAMPUS_THROUGH), files,
    'the released campus checks section is closed; a new migration belongs to a later section')
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Community campus checks release', files,
    rechecks: [CAP, MEMBER, REPLY], suffix: ' (C, then D).', hashed: true, firstErrors: [],
  })
  const before = section.indexOf('#### Before every run\n')
  const application = section.indexOf('#### Application steps\n')
  assert.ok(before >= 0 && before < application, 'the checks before every run come before the steps')
  const preflight = section.slice(before, application)
  for (const line of [
    'SELECT singleton, enabled FROM private.community_member_event_config;',
    'SELECT singleton, enabled FROM private.community_reply_notice_config;',
    "SELECT count(*) FROM public.community_events WHERE source_type = 'campus';",
    '`COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment.',
  ]) assert.ok(preflight.includes(line), 'before every run: ' + line)
  const verified = files.map(file => String(steps.findIndex(row => row[2] === 'VERIFY_' + file) + 1))
  const prose = section.replace(/\s+/g, ' ')
  for (const sentence of [
    'Before sending a PRECHECK or VERIFY, check that it contains `SET TRANSACTION READ ONLY`, ends in `ROLLBACK;` and contains no `COMMIT;`.',
    'Through it, a PRECHECK or VERIFY step passes only when the response is HTTP 200 or 201 and the body is exactly the empty JSON array `[]`; any other status, any other body or no response fails the step.',
    'An APPLY passes only when the migrations endpoint returns HTTP 200 or 201 and a fresh ledger read then holds its full filename stem.',
    'The Expected NOTICE column is what a psql replay prints; the hosted endpoint returns no NOTICE, so there each step is judged only by the rule at the top of this section.',
    'through step ' + steps.length,
    'a run that stops after step ' + verified.join(' or step ') + ' has not finished',
    'merges only after step ' + steps.length + ' has passed on production.',
  ]) assert.ok(prose.includes(sentence), sentence)
  assert.doesNotMatch(prose, /end it only on a VERIFY step|does not require C on either database/)
  assert.match(prose, /This sequence was applied in full on staging \(2026-12-12T00:24:29Z\) and production \(run started 01:35Z the same day\)\. Do not run it again on either database/)
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), ['PRECHECK fails', 'APPLY: committed', 'APPLY: absent',
    'APPLY: unknown', 'VERIFY of C or D fails', 'Steps 7-9 or a switch read fail'])
  assert.ok(failures.find(line => line.includes('APPLY: committed')).includes('step ' + verified[0] + ' for C, step ' + verified[1] + ' for D'))
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells),
    [['neither', '1'], ['`20261127175345_community_campus_checks` only', verified[0]], ['both', verified[1]]])
})

test('the released member invisible-text section keeps E and its sent bytes', async () => {
  const files = (await migrationFiles()).filter(file => file.slice(0, 14) > CAMPUS_THROUGH && file.slice(0, 14) <= E_THROUGH)
  assert.deepEqual(files, ['20261216021530_community_member_invisible.sql'], 'the released member invisible-text section is closed; a new migration belongs to a later section')
  const [migration] = files
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Community member invisible-text release', files: [migration],
    rechecks: [VERIFY_D, CAP, REPLY], suffix: ' (E).', hashed: true, firstErrors: [[migration.slice(0, 14), '20261122035253']],
  })
  const before = section.indexOf('#### Before every run\n')
  const application = section.indexOf('#### Application steps\n')
  assert.ok(before >= 0 && before < application, 'the checks before every run come before the steps')
  const preflight = section.slice(before, application)
  for (const line of [
    '- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment.',
    '- A ledger read by name must hold `20261127175345_community_campus_checks` and `20261207155104_community_campus_manual`; otherwise stop.',
    '- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled false.',
    '- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true',
    "- `SELECT count(*) FROM public.community_events WHERE source_type = 'member';`",
  ]) assert.ok(preflight.includes(line), 'before every run: ' + line)
  const prose = section.replace(/\s+/g, ' ')
  for (const sentence of [
    'through step ' + steps.length,
    'a run that stops after step 3 has not finished',
    'the reply switch one row with enabled true',
    'The member switch is not turned on anywhere until step 6 has passed on both databases.',
    'Migration E adds no function, and no client calls anything new, so the change may merge before this sequence runs; the client change only strips more text locally and works against either server.',
    'The order is: the change merges, then this sequence runs on staging, then on production; the member switch is considered only after step 6 has passed on both databases.',
  ]) assert.ok(prose.includes(sentence), sentence)
  assert.match(prose, /This sequence was applied in full on staging \(2026-12-18T01:30:27Z\) and production \(03:51:24Z the same day\)\. Do not run it again on either database/)
  assert.doesNotMatch(prose, /each must still return one row with enabled false|Neither switch|merges only after/)
  assert.deepEqual(tables[3].split('\n').slice(2).map(line => cells(line)[0]), ['PRECHECK fails', 'APPLY: committed', 'APPLY: absent',
    'APPLY: unknown', 'VERIFY of E fails', 'Steps 4-6 or a switch read fail'])
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, '3']])
  assert.ok(prose.includes('send each PRECHECK and VERIFY as its own request through the Management API SQL endpoint as the database owner, the same way as the public-content invisible-text release below, so that both pending releases are sent alike. Each file still opens its own read-only transaction.'), 'E: who sends each PRECHECK and VERIFY')
  assert.ok(prose.includes('A ledger read by name for `' + stem + '` gives the starting step in the table below.'), 'E: the ledger read that gives the starting step')
  assert.ok(cells(tables[3].split('\n').find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`community_member_invisible_precheck_already_applied` means E was applied before this run'), 'E: PRECHECK fails after E was applied')
})

test('the released public-content invisible-text section keeps F and its sent bytes', async () => {
  const files = (await migrationFiles()).filter(file => file.slice(0, 14) > E_THROUGH && file.slice(0, 14) <= RELEASED_THROUGH)
  const migration = files.find(file => file.endsWith('_community_public_content_invisible.sql'))
  assert.deepEqual(files, [migration], 'the released public-content invisible-text section is closed; a new migration belongs to a later section')
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Community public-content invisible-text release', files: [migration],
    rechecks: ['VERIFY_20261216021530_community_member_invisible.sql', VERIFY_D, CAP, REPLY], suffix: ' (F).',
    hashed: true, firstErrors: [], switches: { [REPLY]: 't' },
  })
  const before = section.indexOf('#### Before every run\n')
  const application = section.indexOf('#### Application steps\n')
  assert.ok(before >= 0 && before < application, 'the checks before every run come before the steps')
  const preflight = section.slice(before, application)
  for (const line of [
    '- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set in any Vercel environment; otherwise stop.',
    '- A ledger read by name must hold `20261216021530_community_member_invisible`, and the release owner must hold the written result that the Community member invisible-text release passed step 6 on this database; otherwise stop.',
    '- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled false; otherwise stop.',
    '- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true (the reply switch was turned on in both databases on 2026-12-12; if it is turned off again, change this line and the same line of the Community member invisible-text release before running either section); otherwise stop.',
  ]) assert.ok(preflight.includes(line), 'before every run: ' + line)
  const prose = section.replace(/\s+/g, ' ')
  for (const sentence of [
    'In this section the Expected NOTICE column is what each file raises, with each switch notice at the state this section requires; a fresh psql replay prints the reply switch at its default, enabled=f, and the hosted endpoint returns no NOTICE, so there each step is judged only by the rule at the top of this section.',
    'through step ' + steps.length,
    'a run that stops after step 3 has not finished',
    'Migration F adds two private functions that no API role can call and redefines five existing functions in place without changing their signatures or grants; it adds no trigger and no client calls anything new, so the change may merge before this sequence runs, and the client change adds local visibility checks and moderates a judgment copy of these fields; it calls no new RPC and changes no stored value, so it works against either server.',
    'The order is: the member invisible-text change merges, then this change merges; on each database this sequence runs only after the Community member invisible-text release has passed step 6 there, staging first, then production.',
    'The member switch is not turned on anywhere until this sequence has passed step 7 on both databases.',
    'Until this sequence has passed step 2 on a database, `scripts/schema-drift-probe.mjs` lists `private.public_content_judgment` and `private.assert_public_content_visible` as missing there; that is expected, not drift.',
    'It does not compare the five redefined bodies, so only the ledger and `VERIFY_' + migration + '` show whether F is applied on a database.',
    'A ledger read by name for `20261216144317_community_public_content_invisible` gives the starting step:',
  ]) assert.ok(prose.includes(sentence), sentence)
  assert.match(prose, /This sequence was applied in full on staging \(2026-12-18T01:30:34Z\) and production \(03:51:33Z the same day\)\. Do not run it again on either database/)
  assert.doesNotMatch(prose, /Neither switch|merges only after/)
  assert.deepEqual(tables[3].split('\n').slice(2).map(line => cells(line)[0]), ['PRECHECK fails', 'APPLY: committed', 'APPLY: absent',
    'APPLY: unknown', 'VERIFY of F fails', 'Steps 4-7 or a switch read fail'])
  assert.ok(section.includes('| VERIFY of F fails | F is applied but not as reviewed | Stop. Follow Migration roll-forward. |'), 'VERIFY of F fails row')
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, '3']])
  assert.ok(prose.includes('send each PRECHECK and VERIFY as its own request through the Management API SQL endpoint as the database owner, not through a read-only role: VERIFY_' + migration + ' calls two private functions whose EXECUTE this migration revokes from PUBLIC and the API roles and grants to no other role, so step 3 needs the owner. Each file still opens its own read-only transaction.'), 'F: who sends each PRECHECK and VERIFY')
  assert.ok(cells(tables[3].split('\n').find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`community_public_content_invisible_precheck_already_applied` means F was applied before this run'), 'F: PRECHECK fails after F was applied')
})

test('G is in the reply survives parent release', async () => {
  const pending = (await migrationFiles()).filter(file => file.slice(0, 14) > RELEASED_THROUGH)
  const migration = pending.find(file => file.endsWith('_community_reply_survives_parent.sql'))
  assert.ok(migration, 'migration G is waiting for its release section')
  const verifyE = 'VERIFY_20261216021530_community_member_invisible.sql'
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  // Both switches are on in both databases, so the two switch notices read enabled=t.
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Community reply survives parent release', files: [migration],
    rechecks: ['VERIFY_20261216144317_community_public_content_invisible.sql', verifyE, VERIFY_D, CAP, REPLY], suffix: ' (G).',
    hashed: true, firstErrors: [], switches: { [verifyE]: 't', [REPLY]: 't' },
  })
  const before = section.indexOf('#### Before every run\n')
  const application = section.indexOf('#### Application steps\n')
  assert.ok(before >= 0 && before < application, 'the checks before every run come before the steps')
  const preflight = section.slice(before, application).split('\n').filter(line => line.startsWith('- '))
  const checks = [
    '- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set',
    '- A ledger read by name must hold `20261216144317_community_public_content_invisible`',
    '- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true',
    '- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true',
  ]
  assert.equal(preflight.length, checks.length, 'before every run: one line per check')
  for (const [index, start] of checks.entries()) {
    assert.ok(preflight[index].startsWith(start), 'before every run: ' + start)
    assert.ok(preflight[index].endsWith('; otherwise stop.'), 'before every run ends in otherwise stop: ' + start)
  }
  const verified = steps.findIndex(row => row[2] === 'VERIFY_' + migration) + 1
  const prose = section.replace(/\s+/g, ' ')
  for (const sentence of [
    'through step ' + steps.length,
    'a run that stops after step ' + verified + ' has not finished',
  ]) assert.ok(prose.includes(sentence), sentence)
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), ['PRECHECK fails', 'APPLY: committed', 'APPLY: absent',
    'APPLY: unknown', 'VERIFY of G fails', 'Steps ' + (verified + 1) + '-' + steps.length + ' or a switch read fail'])
  assert.ok(failures.find(line => line.includes('APPLY: committed')).includes('step ' + verified + '.'), 'a committed APPLY continues at VERIFY of G')
  const applied = 'community_reply_survives_parent_precheck_already_applied'
  assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + applied + '`'), 'G: PRECHECK fails after G was applied')
  assert.ok((await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')).includes("RAISE EXCEPTION '" + applied + "'"),
    'PRECHECK of G raises what the failure table names')
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, String(verified)]])
})

test('H is in the listing sold-without-buyer release', async () => {
  const pending = (await migrationFiles()).filter(file => file.slice(0, 14) > RELEASED_THROUGH)
  const migration = pending.find(file => file.endsWith('_listing_sold_without_buyer.sql'))
  assert.ok(migration, 'migration H is waiting for its release section')
  const verifyG = 'VERIFY_20261222180810_community_reply_survives_parent.sql'
  const verifyE = 'VERIFY_20261216021530_community_member_invisible.sql'
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  // G is applied before H, so VERIFY_G is the first recheck. Both switches are on in both databases, so the two
  // switch notices read enabled=t.
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Listing sold-without-buyer release', files: [migration],
    rechecks: [verifyG, 'VERIFY_20261216144317_community_public_content_invisible.sql', verifyE, VERIFY_D, CAP, REPLY], suffix: ' (H).',
    hashed: true, firstErrors: [], switches: { [verifyE]: 't', [REPLY]: 't' },
  })
  const before = section.indexOf('#### Before every run\n')
  const application = section.indexOf('#### Application steps\n')
  assert.ok(before >= 0 && before < application, 'the checks before every run come before the steps')
  const preflight = section.slice(before, application).split('\n').filter(line => line.startsWith('- '))
  const checks = [
    '- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set',
    '- A ledger read by name must hold `20261216144317_community_public_content_invisible` and `20261222180810_community_reply_survives_parent`',
    '- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true',
    '- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true',
  ]
  assert.equal(preflight.length, checks.length, 'before every run: one line per check')
  for (const [index, start] of checks.entries()) {
    assert.ok(preflight[index].startsWith(start), 'before every run: ' + start)
    assert.ok(preflight[index].endsWith('; otherwise stop.'), 'before every run ends in otherwise stop: ' + start)
  }
  const verified = steps.findIndex(row => row[2] === 'VERIFY_' + migration) + 1
  const prose = section.replace(/\s+/g, ' ')
  for (const sentence of [
    'through step ' + steps.length,
    'a run that stops after step ' + verified + ' has not finished',
  ]) assert.ok(prose.includes(sentence), sentence)
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), ['PRECHECK fails', 'APPLY: committed', 'APPLY: absent',
    'APPLY: unknown', 'VERIFY of H fails', 'Steps ' + (verified + 1) + '-' + steps.length + ' or a switch read fail'])
  assert.ok(failures.find(line => line.includes('APPLY: committed')).includes('step ' + verified + '.'), 'a committed APPLY continues at VERIFY of H')
  const applied = 'listing_sold_without_buyer_precheck_already_applied'
  assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + applied + '`'), 'H: PRECHECK fails after H was applied')
  assert.ok((await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')).includes("RAISE EXCEPTION '" + applied + "'"),
    'PRECHECK of H raises what the failure table names')
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, String(verified)]])
})

test('I is in the moderation Latin word-start release', async () => {
  const pending = (await migrationFiles()).filter(file => file.slice(0, 14) > RELEASED_THROUGH)
  const migration = pending.find(file => file.endsWith('_moderation_latin_word_start.sql'))
  assert.ok(migration, 'migration I is waiting for its release section')
  const verifyH = 'VERIFY_20261222182610_listing_sold_without_buyer.sql'
  const verifyG = 'VERIFY_20261222180810_community_reply_survives_parent.sql'
  const verifyE = 'VERIFY_20261216021530_community_member_invisible.sql'
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  // H is applied before I and G before H, so VERIFY_H and VERIFY_G are the first rechecks. Both switches are on in
  // both databases, so the two switch notices read enabled=t.
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Moderation Latin word-start release', files: [migration],
    rechecks: [verifyH, verifyG, 'VERIFY_20261216144317_community_public_content_invisible.sql', verifyE, VERIFY_D, CAP, REPLY], suffix: ' (I).',
    hashed: true, firstErrors: [], switches: { [verifyE]: 't', [REPLY]: 't' },
  })
  const before = section.indexOf('#### Before every run\n')
  const application = section.indexOf('#### Application steps\n')
  assert.ok(before >= 0 && before < application, 'the checks before every run come before the steps')
  const preflight = section.slice(before, application).split('\n').filter(line => line.startsWith('- '))
  const checks = [
    '- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set',
    '- A ledger read by name must hold `20261222182610_listing_sold_without_buyer`',
    '- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true',
    '- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true',
  ]
  assert.equal(preflight.length, checks.length, 'before every run: one line per check')
  for (const [index, start] of checks.entries()) {
    assert.ok(preflight[index].startsWith(start), 'before every run: ' + start)
    assert.ok(preflight[index].endsWith('; otherwise stop.'), 'before every run ends in otherwise stop: ' + start)
  }
  const verified = steps.findIndex(row => row[2] === 'VERIFY_' + migration) + 1
  const prose = section.replace(/\s+/g, ' ')
  for (const sentence of [
    'through step ' + steps.length,
    'a run that stops after step ' + verified + ' has not finished',
  ]) assert.ok(prose.includes(sentence), sentence)
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), ['PRECHECK fails', 'APPLY: committed', 'APPLY: absent',
    'APPLY: unknown', 'VERIFY of I fails', 'Steps ' + (verified + 1) + '-' + steps.length + ' or a switch read fail'])
  assert.ok(failures.find(line => line.includes('APPLY: committed')).includes('step ' + verified + '.'), 'a committed APPLY continues at VERIFY of I')
  const applied = 'moderation_latin_word_start_precheck_already_applied'
  assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + applied + '`'), 'I: PRECHECK fails after I was applied')
  assert.ok((await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')).includes("RAISE EXCEPTION '" + applied + "'"),
    'PRECHECK of I raises what the failure table names')
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, String(verified)]])
})

test('J is in the block boundary allows closing release', async () => {
  const pending = (await migrationFiles()).filter(file => file.slice(0, 14) > RELEASED_THROUGH)
  const migration = pending.find(file => file.endsWith('_block_boundary_allows_closing.sql'))
  assert.ok(migration, 'migration J is waiting for its release section')
  const verifyI = 'VERIFY_20261223014705_moderation_latin_word_start.sql'
  const verifyH = 'VERIFY_20261222182610_listing_sold_without_buyer.sql'
  const verifyG = 'VERIFY_20261222180810_community_reply_survives_parent.sql'
  const verifyE = 'VERIFY_20261216021530_community_member_invisible.sql'
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  // I, H and G are applied before J, so their VERIFY files are the first rechecks, newest first. Both switches are on in
  // both databases, so the two switch notices read enabled=t. J replaces the body VERIFY_20261114015420 pins: the
  // section gives that file's first error, and checkRelease requires its md5 to be the one VERIFY of J pins.
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Block boundary allows closing release', files: [migration],
    rechecks: [verifyI, verifyH, verifyG, 'VERIFY_20261216144317_community_public_content_invisible.sql', verifyE, VERIFY_D, CAP, REPLY], suffix: ' (J).',
    hashed: true, firstErrors: [[migration.slice(0, 14), '20261114015420']], switches: { [verifyE]: 't', [REPLY]: 't' },
  })
  const handover = /^- After `\d{14}`, VERIFY_20261114015420:\n {2}`([^`]+)`\.$/m.exec(section)
  assert.deepEqual(handover[1].split(':').slice(0, 2), ['restricted_account_writes_function_body', 'public.enforce_chat_block_boundary()'],
    'the hand-over names the check and the function J replaces')
  const before = section.indexOf('#### Before every run\n')
  const application = section.indexOf('#### Application steps\n')
  assert.ok(before >= 0 && before < application, 'the checks before every run come before the steps')
  const preflight = section.slice(before, application).split('\n').filter(line => line.startsWith('- '))
  const checks = [
    '- `COMMUNITY_SYNC_CAMPUS_EVENTS` is not set',
    '- A ledger read by name must hold `20261216144317_community_public_content_invisible`, `20261222180810_community_reply_survives_parent`, `20261222182610_listing_sold_without_buyer` and `20261223014705_moderation_latin_word_start`',
    '- `SELECT singleton, enabled FROM private.community_member_event_config;` returns exactly one row with singleton true and enabled true',
    '- `SELECT singleton, enabled FROM private.community_reply_notice_config;` returns exactly one row with singleton true and enabled true',
  ]
  assert.equal(preflight.length, checks.length, 'before every run: one line per check')
  for (const [index, start] of checks.entries()) {
    assert.ok(preflight[index].startsWith(start), 'before every run: ' + start)
    assert.ok(preflight[index].endsWith('; otherwise stop.'), 'before every run ends in otherwise stop: ' + start)
  }
  const verified = steps.findIndex(row => row[2] === 'VERIFY_' + migration) + 1
  const prose = section.replace(/\s+/g, ' ')
  for (const sentence of [
    'through step ' + steps.length,
    'a run that stops after step ' + verified + ' has not finished',
  ]) assert.ok(prose.includes(sentence), sentence)
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), ['PRECHECK fails', 'APPLY: committed', 'APPLY: absent',
    'APPLY: unknown', 'VERIFY of J fails', 'Steps ' + (verified + 1) + '-' + steps.length + ' or a switch read fail'])
  assert.ok(failures.find(line => line.includes('APPLY: committed')).includes('step ' + verified + '.'), 'a committed APPLY continues at VERIFY of J')
  const precheck = await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')
  for (const refusal of ['block_boundary_allows_closing_precheck_already_applied', 'block_boundary_allows_closing_precheck_missing_h']) {
    assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + refusal + '`'), 'J: PRECHECK fails with ' + refusal)
    assert.ok(precheck.includes("RAISE EXCEPTION '" + refusal + "'"), 'PRECHECK of J raises what the failure table names: ' + refusal)
  }
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, String(verified)]])
})

test('K is in the write retries and meetup follow-ups release', async () => {
  const pending = (await migrationFiles()).filter(file => file.slice(0, 14) > RELEASED_THROUGH)
  const migration = pending.find(file => file.endsWith('_write_retries_and_meetup_followups.sql'))
  assert.ok(migration, 'migration K is waiting for its release section')
  const verifyK = 'VERIFY_' + migration
  const verifyJ = 'VERIFY_20261223014707_block_boundary_allows_closing.sql'
  const verifyI = 'VERIFY_20261223014705_moderation_latin_word_start.sql'
  const verifyH = 'VERIFY_20261222182610_listing_sold_without_buyer.sql'
  const verifyG = 'VERIFY_20261222180810_community_reply_survives_parent.sql'
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  // J, I, H and G are applied before K, so their VERIFY files are the first rechecks, newest first. K replaces a body
  // VERIFY_20261216021530 pins, so that file is not a recheck here: VERIFY of K carries its other checks on and raises
  // its member switch notice. Both switches are on in both databases, so the two switch notices read enabled=t. The
  // section gives the first errors of the two files K supersedes, and checkRelease requires each md5 to be one that
  // VERIFY of K pins.
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Write retries and meetup follow-ups release', files: [migration],
    rechecks: [verifyJ, verifyI, verifyH, verifyG, 'VERIFY_20261216144317_community_public_content_invisible.sql', VERIFY_D, CAP, REPLY], suffix: ' (K).',
    hashed: true, firstErrors: [[migration.slice(0, 14), '20261216021530'], [migration.slice(0, 14), '20261114015420']],
    switches: { [verifyK]: 't', [REPLY]: 't' },
  })
  const handovers = [...section.matchAll(/^- After `\d{14}`, VERIFY_(\d{14}):\n {2}`([^`]+)`\.$/gm)]
    .map(match => [match[1], ...match[2].split(':').slice(0, 2)])
  assert.deepEqual(handovers, [
    ['20261216021530', 'community_member_events_function_body', 'public.rl_posts_before_insert()'],
    ['20261114015420', 'restricted_account_writes_function_body', 'public.make_offer(uuid,numeric,uuid,text)'],
  ], 'the hand-overs name the checks and the functions K replaces')
  assert.equal(steps.find(row => row[2] === verifyK)[3], 'community_member_events_switch|enabled=t',
    'VERIFY of K raises the member switch notice, on in both databases')
  // Both switch sections run VERIFY of K once K is applied: VERIFY_20261216021530 stops by design after K.
  for (const heading of ['## Reply notice switch', '## Member events switch']) {
    assert.ok(sectionOf(source, heading)?.includes('supabase/_ops/' + verifyK), heading + ' names VERIFY of K')
  }
  const verified = steps.findIndex(row => row[2] === verifyK) + 1
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), ['PRECHECK fails', 'APPLY: committed', 'APPLY: absent',
    'APPLY: unknown', 'VERIFY of K fails', 'Steps ' + (verified + 1) + '-' + steps.length + ' or a switch read fail'])
  const precheck = await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')
  for (const refusal of ['write_retries_and_meetup_followups_precheck_already_applied', 'write_retries_and_meetup_followups_precheck_missing_j']) {
    assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + refusal + '`'), 'K: PRECHECK fails with ' + refusal)
    assert.ok(precheck.includes("RAISE EXCEPTION '" + refusal + "'"), 'PRECHECK of K raises what the failure table names: ' + refusal)
  }
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, String(verified)]])
})

test('L is in the post translation server-owned release', async () => {
  const pending = (await migrationFiles()).filter(file => file.slice(0, 14) > RELEASED_THROUGH)
  const migration = pending.find(file => file.endsWith('_post_translation_server_owned.sql'))
  assert.ok(migration, 'migration L is waiting for its release section')
  const verifyL = 'VERIFY_' + migration
  const regressionL = 'REGRESSION_' + migration
  const regression = await readFile(new URL('supabase/_ops/' + regressionL, root), 'utf8')
  assert.deepEqual([sha256(regression), sha256(regression.split('\n').filter(line => line !== '\\set ON_ERROR_STOP on').join('\n'))],
    FROZEN[regressionL], 'L: regression bytes')
  const verifyJ = 'VERIFY_20261223014707_block_boundary_allows_closing.sql'
  const verifyI = 'VERIFY_20261223014705_moderation_latin_word_start.sql'
  const verifyH = 'VERIFY_20261222182610_listing_sold_without_buyer.sql'
  const verifyG = 'VERIFY_20261222180810_community_reply_survives_parent.sql'
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  // J, I, H and G are applied before L, so their VERIFY files are the first rechecks, newest first. L adds a trigger to
  // posts and takes back a column privilege there. VERIFY of K, VERIFY_20261216144317 and VERIFY_20261112120000 pin
  // those, so none of the three is a recheck here: VERIFY of L carries their other checks on and raises the member
  // switch notice. Both switches are on in both databases, so the two switch notices read enabled=t. The section
  // gives the first errors of the three files L supersedes.
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Post translation server-owned release', files: [migration],
    rechecks: [verifyJ, verifyI, verifyH, verifyG, VERIFY_D, CAP, REPLY], suffix: ' (L).', hashed: true,
    firstErrors: [],
    switches: { [verifyL]: 't', [REPLY]: 't' },
  })
  // Each of the three prints the list it found, not a function body: the triggers of posts, twice, and the columns of
  // a post a member may update, of which there is none. The lists are the ones VERIFY of L pins.
  const verifySql = await readFile(new URL('supabase/_ops/' + verifyL, root), 'utf8')
  const triggers = /'(aa_restricted_account_write:19,[^']*,enforce_post_translation_server_owned:7,[^']*)'/.exec(verifySql)?.[1]
  assert.ok(triggers, 'VERIFY of L pins the triggers of posts with the one L adds')
  assert.equal(verifySql.split(`'${triggers}'`).length - 1, 2, 'both carried checks pin the same trigger list')
  assert.ok(verifySql.includes("('public.posts', 'authenticated', 'UPDATE', '')"), 'VERIFY of L pins that a member updates no column of a post')
  const handovers = [...section.matchAll(/^- After `\d{14}`, (VERIFY_\d{14}_(?:write_retries_and_meetup_followups|community_public_content_invisible|community_post_topics)\.sql):\n {2}`([^`]+)`\.$/gm)].map(match => [match[1], match[2]])
  assert.deepEqual(handovers, [
    ['VERIFY_20261223073549_write_retries_and_meetup_followups.sql', 'community_member_events_topic_triggers:' + triggers],
    ['VERIFY_20261216144317_community_public_content_invisible.sql', 'community_public_content_invisible_triggers:public.posts:' + triggers],
    ['VERIFY_20261112120000_community_post_topics.sql', 'community_topics_update_acl_drift:<NULL>'],
  ], 'the hand-overs give what each superseded file prints first')
  const inventoryDiagnostics = [...section.matchAll(/^- After `\d{14}`, (VERIFY_\d{8,14}_reconcile_[a-z_]+\.sql):\n {2}`([^`]+)`\.$/gm)]
    .map(match => [match[1], match[2]])
  assert.deepEqual(inventoryDiagnostics, [
    ['VERIFY_20260718_reconcile_app_table_acl_boundaries.sql', 'verify_failed: column ACL mismatch count 37'],
    ['VERIFY_20260719151729_reconcile_plaza_base_table_acl.sql', 'verify_failed: Plaza column ACL mismatch count 18'],
  ], 'the July inventories keep their recorded first diagnostics after L')
  assert.equal(steps.find(row => row[2] === verifyL)[3], 'community_member_events_switch|enabled=t',
    'VERIFY of L raises the member switch notice, on in both databases')
  // Both switch sections run VERIFY of L once L is applied: VERIFY of K stops by design after L.
  for (const heading of ['## Reply notice switch', '## Member events switch']) {
    assert.ok(sectionOf(source, heading)?.includes('supabase/_ops/' + verifyL), heading + ' names VERIFY of L')
  }
  const before = section.indexOf('#### Before every run\n')
  const application = section.indexOf('#### Application steps\n')
  assert.ok(before >= 0 && before < application, 'the checks before every run come before the steps')
  const preflight = section.slice(before, application).split('\n').filter(line => line.startsWith('- '))
  assert.equal(preflight.length, 4, 'before every run: one line per check')
  for (const line of preflight) assert.ok(line.endsWith('; otherwise stop.'), 'before every run ends in otherwise stop: ' + line.slice(0, 60))
  assert.ok(preflight[1].includes('`20261223073549_write_retries_and_meetup_followups`'), 'before every run: the ledger holds K')
  const verified = steps.findIndex(row => row[2] === verifyL) + 1
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), ['No answer to a PRECHECK, VERIFY or switch read', 'PRECHECK fails', 'APPLY: committed', 'APPLY: absent',
    'APPLY: unknown', 'VERIFY of L fails', 'Steps ' + (verified + 1) + '-' + steps.length + ' or a switch read fail'])
  const precheck = await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')
  for (const refusal of ['post_translation_server_owned_precheck_already_applied', 'post_translation_server_owned_precheck_missing_k']) {
    assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + refusal + '`'), 'L: PRECHECK fails with ' + refusal)
    assert.ok(precheck.includes("RAISE EXCEPTION '" + refusal + "'"), 'PRECHECK of L raises what the failure table names: ' + refusal)
  }
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, String(verified)]])
})

test('N is in the write limits and moderation release', async () => {
  const pending = (await migrationFiles()).filter(file => file.slice(0, 14) > RELEASED_THROUGH)
  const migration = pending.find(file => file.endsWith('_write_limits_and_moderation.sql'))
  assert.ok(migration, 'migration N is waiting for its release section')
  const verifyN = 'VERIFY_' + migration
  const regressionN = 'REGRESSION_' + migration
  const regression = await readFile(new URL('supabase/_ops/' + regressionN, root), 'utf8')
  assert.deepEqual([sha256(regression), sha256(regression.split('\n').filter(line => line !== '\\set ON_ERROR_STOP on').join('\n'))],
    FROZEN[regressionN], 'N: regression bytes')
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Write limits and moderation release', files: [migration],
    rechecks: ['VERIFY_20261223014707_block_boundary_allows_closing.sql',
      'VERIFY_20261223014705_moderation_latin_word_start.sql',
      'VERIFY_20261222182610_listing_sold_without_buyer.sql',
      'VERIFY_20261222180810_community_reply_survives_parent.sql', VERIFY_D, CAP, REPLY],
    suffix: ' (N).', hashed: true,
    firstErrors: [[migration.slice(0, 14), '20261223172050'], [migration.slice(0, 14), '20261223073549'],
      [migration.slice(0, 14), '20261216144317'], [migration.slice(0, 14), '20261114015420']],
    switches: { [verifyN]: 't', [REPLY]: 't' },
  })
  const handovers = [...section.matchAll(/^- After `\d{14}`, VERIFY_(\d{14}):\n {2}`([^`]+)`\.$/gm)]
    .map(match => [match[1], ...match[2].split(':').slice(0, 2)])
  assert.deepEqual(handovers, [
    ['20261223172050', 'write_retries_and_meetup_followups_function_body', 'public.make_offer(uuid,numeric,uuid,text)'],
    ['20261223073549', 'write_retries_and_meetup_followups_function_body', 'public.make_offer(uuid,numeric,uuid,text)'],
    ['20261216144317', 'community_public_content_invisible_function_body', 'private.enforce_public_write_payload_boundary()'],
    ['20261114015420', 'restricted_account_writes_function_body', 'public.make_offer(uuid,numeric,uuid,text)'],
  ])
  const verifySql = await readFile(new URL('supabase/_ops/' + verifyN, root), 'utf8')
  const verifyL = await readFile(new URL('supabase/_ops/VERIFY_20261223172050_post_translation_server_owned.sql', root), 'utf8')
  const carried = verifySql.slice(verifySql.indexOf('DO $verify$', verifySql.indexOf('$verify$;') + '$verify$;'.length))
  const lChecks = verifyL.slice(verifyL.indexOf('DO $verify$'))
  let expectedChecks = lChecks
  for (const [before, after] of [
    ['c8aac4363588760326680d528cb6fc33', '862d3e864331357710ae9b9aa16c4def'],
    ['09ba7920ed5fa6d9900e7e0c8b66f2ce', '3586a1e4cece3a3fd00e793d25a0b7e1'],
    ['e57f36342fa8fdb810c5b9ec6c3b9b09', '7eea381bc74d1820851b29882e603071'],
    ['69c9510d4a9a8d0d4ec7f90d549b9e7a', '4dcb398473a5b2a2afa69433b9e53f38'],
    ['fc9a21ef09f6d6bbaa292d72a79a3ddd', 'fda6d11208e98d2486cbf034bde43fd0'],
  ]) expectedChecks = expectedChecks.replaceAll(before, after)
  assert.equal(carried, expectedChecks, 'N carries every check from L')
  for (const heading of ['## Reply notice switch', '## Member events switch']) {
    assert.ok(sectionOf(source, heading)?.includes('supabase/_ops/' + verifyN), heading + ' names VERIFY of N')
  }
  const before = section.indexOf('#### Before every run\n')
  const application = section.indexOf('#### Application steps\n')
  assert.ok(before >= 0 && before < application)
  const preflight = section.slice(before, application).split('\n').filter(line => line.startsWith('- '))
  assert.equal(preflight.length, 4)
  for (const line of preflight) assert.ok(line.endsWith('; otherwise stop.'))
  assert.ok(preflight[1].includes('`20261223172050_post_translation_server_owned`'))
  const verified = steps.findIndex(row => row[2] === verifyN) + 1
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), ['No answer to a PRECHECK, VERIFY or switch read', 'PRECHECK fails', 'APPLY: committed', 'APPLY: absent',
    'APPLY: unknown', 'VERIFY of N fails', 'Steps ' + (verified + 1) + '-' + steps.length + ' or a switch read fail'])
  const precheck = await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')
  for (const refusal of ['write_limits_and_moderation_precheck_already_applied', 'write_limits_and_moderation_precheck_missing_l']) {
    assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + refusal + '`'))
    assert.ok(precheck.includes("RAISE EXCEPTION '" + refusal + "'"))
  }
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, String(verified)]])
})

test('O is in the email reminder switch release', async () => {
  const pending = (await migrationFiles()).filter(file => file.slice(0, 14) > RELEASED_THROUGH)
  const migration = pending.find(file => file.endsWith('_email_reminder_switch.sql'))
  assert.ok(migration, 'migration O is waiting for its release section')
  const regressionName = 'REGRESSION_' + migration
  const regression = await readFile(new URL('supabase/_ops/' + regressionName, root), 'utf8')
  assert.deepEqual([sha256(regression), sha256(regression.split('\n').filter(line => line !== '\\set ON_ERROR_STOP on').join('\n'))],
    FROZEN[regressionName], 'O: regression bytes')
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  const verifyN = 'VERIFY_20261223172052_write_limits_and_moderation.sql'
  const { tables, steps } = await checkRelease(source, {
    heading: '### Email reminder switch release', files: [migration],
    rechecks: [verifyN, 'VERIFY_20261223014707_block_boundary_allows_closing.sql',
      'VERIFY_20261223014705_moderation_latin_word_start.sql',
      'VERIFY_20261222182610_listing_sold_without_buyer.sql',
      'VERIFY_20261222180810_community_reply_survives_parent.sql', VERIFY_D, CAP, REPLY],
    suffix: ' (O).', hashed: true, firstErrors: [],
    switches: { [verifyN]: 't', [REPLY]: 't' },
  })
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), [
    'No answer to a PRECHECK, VERIFY or switch read', 'PRECHECK fails', 'APPLY: committed',
    'APPLY: absent', 'APPLY: unknown', 'VERIFY of O fails',
    'Steps 4-' + steps.length + ' or a switch read fail',
  ])
  const precheck = await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')
  for (const refusal of ['email_reminder_switch_precheck_already_applied',
    'email_reminder_switch_precheck_missing_n', 'email_reminder_switch_precheck_column']) {
    assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + refusal + '`'))
    assert.ok(precheck.includes("RAISE EXCEPTION '" + refusal + "'"))
  }
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, '3']])
})

test('Q is in the saved search ride route release', async () => {
  const pending = (await migrationFiles()).filter(file => file.slice(0, 14) > RELEASED_THROUGH)
  const migration = pending.find(file => file.endsWith('_saved_search_ride_route.sql'))
  assert.ok(migration, 'migration Q is waiting for its release section')
  const verifyQ = 'VERIFY_' + migration
  const regressionName = 'REGRESSION_' + migration
  const regression = await readFile(new URL('supabase/_ops/' + regressionName, root), 'utf8')
  assert.deepEqual([sha256(regression), sha256(regression.split('\n').filter(line => line !== '\\set ON_ERROR_STOP on').join('\n'))],
    FROZEN[regressionName], 'Q: regression bytes')
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  const verifyN = 'VERIFY_20261223172052_write_limits_and_moderation.sql'
  // O is applied before Q, so VERIFY of O is the first recheck. Q replaces two bodies VERIFY of N pins, so that file
  // is not a recheck here: VERIFY of Q carries its checks on and raises its member switch notice. The section gives
  // the first errors of the four files that pin a body Q replaces, and checkRelease requires each md5 to be one
  // VERIFY of Q pins.
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Saved search ride route release', files: [migration],
    rechecks: ['VERIFY_20261224165903_email_reminder_switch.sql', 'VERIFY_20261223014707_block_boundary_allows_closing.sql',
      'VERIFY_20261223014705_moderation_latin_word_start.sql',
      'VERIFY_20261222182610_listing_sold_without_buyer.sql',
      'VERIFY_20261222180810_community_reply_survives_parent.sql', VERIFY_D, CAP, REPLY],
    suffix: ' (Q).', hashed: true,
    firstErrors: [[migration.slice(0, 14), '20261223172052'], [migration.slice(0, 14), '20261223172050'], [migration.slice(0, 14), '20261223073549'],
      [migration.slice(0, 14), '20261216144317']],
    switches: { [verifyQ]: 't', [REPLY]: 't' },
  })
  const handovers = [...section.matchAll(/^- After `\d{14}`, VERIFY_(\d{14}):\n {2}`([^`]+)`\.$/gm)]
    .map(match => [match[1], ...match[2].split(':')])
  const signature = 'public.process_listing_notification_job(integer)'
  const boundary = 'private.enforce_public_write_payload_boundary()'
  const replaced = handovers[1]?.[3]
  const replacedBoundary = handovers[0]?.[3]
  assert.deepEqual(handovers, [
    ['20261223172052', 'write_limits_and_moderation_function_body', boundary, replacedBoundary],
    ['20261223172050', 'write_retries_and_meetup_followups_function_body', signature, replaced],
    ['20261223073549', 'write_retries_and_meetup_followups_function_body', signature, replaced],
    ['20261216144317', 'community_public_content_invisible_function_body', boundary, replacedBoundary],
  ], 'the hand-overs name the check, the function Q replaces and the md5 VERIFY of Q pins')
  const old = '7e862ef80da2ac688dc2034bcf92e969'
  const oldBoundary = '4dcb398473a5b2a2afa69433b9e53f38'
  const verifySql = await readFile(new URL('supabase/_ops/' + verifyQ, root), 'utf8')
  const verifyNSql = await readFile(new URL('supabase/_ops/' + verifyN, root), 'utf8')
  const checks = sql => sql.slice(sql.indexOf('\\set ON_ERROR_STOP on\n'))
  assert.equal(verifyNSql.split(`'${old}'`).length, 2, 'VERIFY of N pins the listing worker Q replaces once')
  assert.equal(verifyNSql.split(`'${oldBoundary}'`).length, 5, 'VERIFY of N pins the write boundary Q replaces in four places')
  assert.equal(checks(verifySql), checks(verifyNSql).replace(`'${old}'`, `'${replaced}'`)
    .replaceAll(`'${oldBoundary}'`, `'${replacedBoundary}'`), 'Q carries every check from N')
  const migrationSql = await readFile(new URL('supabase/migrations/' + migration, root), 'utf8')
  for (const md5 of [old, replaced, oldBoundary]) assert.ok(migrationSql.includes(`'${md5}'`), 'the guard of Q names ' + md5)
  for (const heading of ['## Reply notice switch', '## Member events switch']) {
    assert.ok(sectionOf(source, heading)?.includes('supabase/_ops/' + verifyQ), heading + ' names VERIFY of Q')
  }
  const before = section.indexOf('#### Before every run\n')
  const application = section.indexOf('#### Application steps\n')
  assert.ok(before >= 0 && before < application)
  const preflight = section.slice(before, application).split('\n').filter(line => line.startsWith('- '))
  assert.equal(preflight.length, 4)
  for (const line of preflight) assert.ok(line.endsWith('; otherwise stop.'))
  assert.ok(preflight[1].includes('`20261224165903_email_reminder_switch`'))
  const verified = steps.findIndex(row => row[2] === verifyQ) + 1
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), ['No answer to a PRECHECK, VERIFY or switch read', 'PRECHECK fails', 'APPLY: committed', 'APPLY: absent',
    'APPLY: unknown', 'VERIFY of Q fails', 'Steps ' + (verified + 1) + '-' + steps.length + ' or a switch read fail'])
  const precheck = await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')
  for (const refusal of ['saved_search_ride_route_precheck_already_applied', 'saved_search_ride_route_precheck_drift',
    'saved_search_ride_route_precheck_missing_n', 'saved_search_ride_route_precheck_missing_o', 'saved_search_ride_route_precheck_column']) {
    assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + refusal + '`'))
    assert.ok(precheck.includes("RAISE EXCEPTION '" + refusal))
  }
  assert.ok(precheck.includes(`RAISE EXCEPTION 'saved_search_ride_route_precheck_drift:${boundary}:%'`)
    && precheck.includes(`'${oldBoundary}'`), 'PRECHECK of Q wants the write boundary N issued')
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, String(verified)]])
})

test('the everyday word list has its own release after Q', async () => {
  const migration = '20261230202314_everyday_words.sql'
  const verifyQ = 'VERIFY_20261229171725_saved_search_ride_route.sql'
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Everyday words release', files: [migration],
    rechecks: [verifyQ, 'VERIFY_20261224165903_email_reminder_switch.sql',
      'VERIFY_20261223014707_block_boundary_allows_closing.sql',
      'VERIFY_20261223014705_moderation_latin_word_start.sql',
      'VERIFY_20261222182610_listing_sold_without_buyer.sql',
      'VERIFY_20261222180810_community_reply_survives_parent.sql', VERIFY_D, CAP, REPLY],
    suffix: ' (W).', hashed: true, firstErrors: [],
    switches: { [verifyQ]: 't', [REPLY]: 't' },
  })
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), [
    'No answer to a PRECHECK, VERIFY or switch read', 'PRECHECK fails', 'APPLY: committed',
    'APPLY: absent', 'APPLY: unknown', 'VERIFY of W fails',
    'Steps 4-' + steps.length + ' or a switch read fail',
  ])
  const precheck = await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')
  for (const refusal of ['everyday_words_precheck_missing_or_inactive', 'everyday_words_precheck_existing_phrase']) {
    assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + refusal + '`'))
    assert.ok(precheck.includes("RAISE EXCEPTION '" + refusal))
  }
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, '3']])
  for (const heading of ['## Reply notice switch', '## Member events switch']) {
    assert.ok(!sectionOf(source, heading)?.includes(migration), heading + ' keeps its existing verification')
  }
  assert.ok(section.includes('SET TRANSACTION READ ONLY'))
})

test('undoing a sale and taking a conversation out of the archive have their own release after W', async () => {
  const migration = '20270101010000_undo_sale_and_unarchive.sql'
  const verifyQ = 'VERIFY_20261229171725_saved_search_ride_route.sql'
  const regressionName = 'REGRESSION_' + migration
  const regression = await readFile(new URL('supabase/_ops/' + regressionName, root), 'utf8')
  assert.deepEqual([sha256(regression), sha256(regression.split('\n').filter(line => line !== '\\set ON_ERROR_STOP on').join('\n'))],
    FROZEN[regressionName], 'Y: regression bytes')
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Undo sale and unarchive release', files: [migration],
    rechecks: ['VERIFY_20261230202314_everyday_words.sql', verifyQ, 'VERIFY_20261224165903_email_reminder_switch.sql',
      'VERIFY_20261223014707_block_boundary_allows_closing.sql',
      'VERIFY_20261222182610_listing_sold_without_buyer.sql',
      'VERIFY_20261222180810_community_reply_survives_parent.sql', VERIFY_D, CAP, REPLY],
    suffix: ' (Y).', hashed: true, firstErrors: [],
    switches: { [verifyQ]: 't', [REPLY]: 't' },
  })
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), [
    'No answer to a PRECHECK, VERIFY or switch read', 'PRECHECK fails', 'APPLY: committed',
    'APPLY: absent', 'APPLY: unknown', 'VERIFY of Y fails',
    'Steps 4-' + steps.length + ' or a switch read fail',
  ])
  const precheck = await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')
  for (const refusal of ['undo_sale_and_unarchive_precheck_already_applied', 'undo_sale_and_unarchive_precheck_drift']) {
    assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + refusal + '`'))
    assert.ok(precheck.includes("RAISE EXCEPTION '" + refusal))
  }
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, '3']])
  const created = [...(await readFile(new URL('supabase/migrations/' + migration, root), 'utf8'))
    .matchAll(/^CREATE (?:OR REPLACE )?FUNCTION (public\.\w+)\(/gm)].map(match => match[1])
  assert.deepEqual(created, ['public.undoable_item_sale', 'public.undo_item_sale', 'public.unarchive_conversation'])
  for (const name of created) assert.ok(section.includes('`' + name + '('), 'the section names ' + name)
  const prose = section.replace(/\s+/g, ' ')
  assert.ok(prose.includes('this change merges only after step ' + steps.length + ' has passed on staging and on production'))
  for (const heading of ['## Reply notice switch', '## Member events switch']) {
    assert.ok(!sectionOf(source, heading)?.includes(migration), heading + ' keeps its existing verification')
  }
})

test('T is in the topic editing release', async () => {
  const migration = '20270101020000_edit_my_topic.sql'
  const verifyT = 'VERIFY_' + migration
  const verifyQ = 'VERIFY_20261229171725_saved_search_ride_route.sql'
  const regressionName = 'REGRESSION_' + migration
  const regression = await readFile(new URL('supabase/_ops/' + regressionName, root), 'utf8')
  assert.deepEqual([sha256(regression), sha256(regression.split('\n').filter(line => line !== '\\set ON_ERROR_STOP on').join('\n'))],
    FROZEN[regressionName], 'T: regression bytes')
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  // T adds a column of posts that visitors and members read, and VERIFY of Q pins those lists. So that file is not a
  // recheck here: VERIFY of T carries its checks on and raises its member switch notice.
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Topic editing release', files: [migration],
    rechecks: ['VERIFY_20270101010000_undo_sale_and_unarchive.sql', 'VERIFY_20261230202314_everyday_words.sql', 'VERIFY_20261224165903_email_reminder_switch.sql',
      'VERIFY_20261223014707_block_boundary_allows_closing.sql',
      'VERIFY_20261222182610_listing_sold_without_buyer.sql',
      'VERIFY_20261222180810_community_reply_survives_parent.sql', VERIFY_D, CAP, REPLY],
    suffix: ' (T).', hashed: true, firstErrors: [],
    switches: { [verifyT]: 't', [REPLY]: 't' },
  })
  const verifySql = await readFile(new URL('supabase/_ops/' + verifyT, root), 'utf8')
  const verifyQSql = await readFile(new URL('supabase/_ops/' + verifyQ, root), 'utf8')
  const readable = sql => [...sql.matchAll(/\('public\.posts', '(anon|authenticated)', 'SELECT', '([^']+)'\)/g)].map(match => [match[1], match[2]])
  const [visitor, member] = readable(verifySql)
  assert.deepEqual([visitor[0], member[0]], ['anon', 'authenticated'])
  assert.deepEqual(readable(verifyQSql), [visitor, member].map(([role, columns]) => [role, columns.replace(',edited_at,', ',')]),
    'the lists of T are those of Q and the new column')
  const own = verifySql.indexOf("-- The column and the function of an author's edit.\n")
  const carried = verifySql.indexOf('-- N. The issued bodies')
  assert.ok(own > 0 && own < carried)
  const checks = sql => sql.slice(sql.indexOf('\\set ON_ERROR_STOP on\n'))
  assert.equal(checks(verifySql.slice(0, own) + verifySql.slice(carried)),
    checks(verifyQSql).replaceAll(',created_at,id,image_dimensions,', ',created_at,edited_at,id,image_dimensions,'),
    'T carries every check from Q')
  const migrationSql = await readFile(new URL('supabase/migrations/' + migration, root), 'utf8')
  const body = /AS \$function\$([\s\S]*?)\$function\$;/.exec(migrationSql)[1]
  assert.ok(verifySql.includes(`'${createHash('md5').update(body).digest('hex')}'`), 'VERIFY of T pins the body T issues')
  assert.deepEqual([...section.matchAll(/^- After `20270101020000`, (VERIFY_\w+\.sql):\n {2}`([^`]+)`\.$/gm)].map(match => [match[1], match[2]]), [
    [verifyQ, 'community_member_events_column_privileges:public.posts:anon:SELECT:' + visitor[1]],
    ['VERIFY_20260718_reconcile_app_table_acl_boundaries.sql', 'verify_failed: column ACL mismatch count 39'],
    ['VERIFY_20260719151729_reconcile_plaza_base_table_acl.sql', 'verify_failed: Plaza column ACL mismatch count 20'],
  ], 'the hand-overs give what each earlier file prints first')
  for (const heading of ['## Reply notice switch', '## Member events switch']) {
    assert.ok(sectionOf(source, heading)?.includes('supabase/_ops/' + verifyT), heading + ' names VERIFY of T')
  }
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), [
    'No answer to a PRECHECK, VERIFY or switch read', 'PRECHECK fails', 'APPLY: committed',
    'APPLY: absent', 'APPLY: unknown', 'VERIFY of T fails',
    'Steps 4-' + steps.length + ' or a switch read fail',
  ])
  const precheck = await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')
  for (const refusal of ['edit_my_topic_precheck_already_applied', 'edit_my_topic_precheck_function_body']) {
    assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + refusal + '`'))
    assert.ok(precheck.includes("RAISE EXCEPTION '" + refusal))
  }
  // The migration compares the same bodies once more in its own transaction.
  const bodies = sql => [...sql.matchAll(/\('([\w.]+\(\))', '([0-9a-f]{32})'\)/g)].map(match => [match[1], match[2]])
  assert.equal(bodies(precheck).length, 7)
  assert.deepEqual(bodies(migrationSql), bodies(precheck))
  for (const [signature] of bodies(precheck)) assert.ok(section.includes('`' + signature + '`'), 'the section names ' + signature)
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, '3']])
})

test('the everyday phrases have their own release after T', async () => {
  const migration = '20270101030000_everyday_phrases.sql'
  // VERIFY of Q stops by design after T, and VERIFY of T carries its checks and its notice.
  const verifyT = 'VERIFY_20270101020000_edit_my_topic.sql'
  const regressionName = 'REGRESSION_' + migration
  const regression = await readFile(new URL('supabase/_ops/' + regressionName, root), 'utf8')
  assert.deepEqual([sha256(regression), sha256(regression.split('\n').filter(line => line !== '\\set ON_ERROR_STOP on').join('\n'))],
    FROZEN[regressionName], 'X: regression bytes')
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  const { section, tables, steps } = await checkRelease(source, {
    heading: '### Everyday phrases release', files: [migration],
    rechecks: [verifyT, 'VERIFY_20270101010000_undo_sale_and_unarchive.sql',
      'VERIFY_20261230202314_everyday_words.sql', 'VERIFY_20261224165903_email_reminder_switch.sql',
      'VERIFY_20261223014707_block_boundary_allows_closing.sql',
      'VERIFY_20261222182610_listing_sold_without_buyer.sql',
      'VERIFY_20261222180810_community_reply_survives_parent.sql', VERIFY_D, CAP, REPLY],
    suffix: ' (X).', hashed: true, firstErrors: [['20270101030000', '20261223014705']],
    switches: { [verifyT]: 't', [REPLY]: 't' },
  })
  const failures = tables[3].split('\n')
  assert.deepEqual(cells(failures[0]), ['Failure', 'State of the database', 'Next'])
  assert.deepEqual(failures.slice(2).map(line => cells(line)[0]), [
    'No answer to a PRECHECK, VERIFY or switch read', 'PRECHECK fails', 'APPLY: committed',
    'APPLY: absent', 'APPLY: unknown', 'VERIFY of X fails',
    'Steps 4-' + steps.length + ' or a switch read fail',
  ])
  const precheck = await readFile(new URL('supabase/_ops/PRECHECK_' + migration, root), 'utf8')
  const applied = await readFile(new URL('supabase/migrations/' + migration, root), 'utf8')
  for (const refusal of ['everyday_phrases_precheck_body', 'everyday_phrases_precheck_columns',
    'everyday_phrases_precheck_missing_or_inactive', 'everyday_phrases_precheck_severity',
    'everyday_phrases_precheck_existing_phrase']) {
    assert.ok(cells(failures.find(line => line.startsWith('| PRECHECK fails ')))[1].includes('`' + refusal + '`'))
    assert.ok(precheck.includes("RAISE EXCEPTION '" + refusal))
    assert.ok(applied.includes("RAISE EXCEPTION '" + refusal))
  }
  const stem = migration.replace(/\.sql$/, '')
  assert.deepEqual(tables[4].split('\n').slice(2).map(cells), [['`' + stem + '` absent', '1'], [stem, '3']])
  assert.ok(section.includes('SET TRANSACTION READ ONLY'))
  const prose = section.replace(/\s+/g, ' ')
  for (const rule of [
    'Posting, messages and comments wait while X waits for the lock, at most five seconds, and from the lock to the commit.',
    'Apply X when no long transaction is open.',
    'After a lock timeout, do not repeat the step at once',
    'After step ' + steps.length + ' on production, run it there once more: only rows named in X may differ from its saved output.',
  ]) assert.ok(prose.includes(rule), rule)
})

test('neither switch turns on before the campus checks release has passed step 9 on both databases', async () => {
  const source = await readFile(new URL('RUNBOOK.md', root), 'utf8')
  for (const heading of ['## Reply notice switch', '## Member events switch']) {
    assert.ok(sectionOf(source, heading)?.includes('The Community campus checks release has passed step 9 on both databases.'), heading)
  }
  const migration = '20261216021530_community_member_invisible.sql'
  const member = sectionOf(source, '## Member events switch')
  assert.ok(member.includes('The Community member invisible-text release has passed step 6 on both databases.'), 'member switch condition 6')
  assert.ok(member.includes('The Community public-content invisible-text release has passed step 7 on both databases.'), 'member switch condition 7')
  assert.ok(member.includes('- Staging: turned on at 2026-12-18T03:55:42Z.'), 'member switch: staging turn-on time')
  assert.ok(member.includes('- Production: turned on at 2026-12-18T03:55:56Z.'), 'member switch: production turn-on time')
  assert.ok(member.includes('VERIFY_' + migration), 'member switch condition 1 names VERIFY_E')
  assert.ok(!member.includes('VERIFY_20261122035253'), 'member switch no longer reads VERIFY_20261122035253')
  assert.ok(sectionOf(source, '## Reply notice switch').includes('VERIFY_' + migration), 'reply switch condition 1 names VERIFY_E')
})

test('no migration after the released sections is waiting without a release section', async () => {
  assert.deepEqual((await migrationFiles()).filter(file => file.slice(0, 14) > RELEASED_THROUGH), ['20261222180810_community_reply_survives_parent.sql', '20261222182610_listing_sold_without_buyer.sql', '20261223014705_moderation_latin_word_start.sql', '20261223014707_block_boundary_allows_closing.sql', '20261223073549_write_retries_and_meetup_followups.sql', '20261223172050_post_translation_server_owned.sql', '20261223172052_write_limits_and_moderation.sql', '20261224165903_email_reminder_switch.sql', '20261229171725_saved_search_ride_route.sql', '20261230202314_everyday_words.sql', '20270101010000_undo_sale_and_unarchive.sql', '20270101020000_edit_my_topic.sql', '20270101030000_everyday_phrases.sql'],
    'a migration after F needs its own release section in RUNBOOK.md and in this test')
})

test('no migration is added at or before the released sections', async () => {
  assert.equal((await migrationFiles()).filter(file => file.slice(0, 14) <= RELEASED_THROUGH).length, 103,
    'a migration timestamped at or before RELEASED_THROUGH belongs to no release section')
})
