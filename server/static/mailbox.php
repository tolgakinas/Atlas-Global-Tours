<?php
/**
 * Travellers' answers for the operations desk, read from the team's own mailbox
 * over IMAP with the login in atlas-mail-config.php (used by bookings.php).
 *
 * The mailbox is opened read-only: nothing is deleted, moved or marked as read.
 * Only emails that answer one of our emails, or come from the address of an
 * enquiry or booking, are kept, as text, next to what the team wrote.
 */

/** How far back the first look goes. */
const MAIL_DAYS = 60;
/** Emails looked at in one go; a fuller mailbox takes several goes. */
const MAIL_BATCH = 300;
const MAIL_BYTES = 400000;

/** Sends one command and returns the untagged replies: array(line, array of literals). */
function imap_cmd($fp, $cmd, $secret = null) {
    static $n = 0;
    $tag = 'A' . ++$n;
    fwrite($fp, "$tag $cmd\r\n");
    $replies = array();
    while (true) {
        $line = '';
        $literals = array();
        while (true) {
            $part = fgets($fp);
            if ($part === false) throw new Exception('The mailbox stopped answering.');
            $line .= rtrim($part, "\r\n");
            if (preg_match('/\{(\d+)\}$/', $line, $m) !== 1) break;
            $data = (string) stream_get_contents($fp, (int) $m[1]);
            if (strlen($data) !== (int) $m[1]) throw new Exception('The mailbox stopped answering.');
            $literals[] = $data;
        }
        if ($secret !== null && strpos($line, '+') === 0) {
            fwrite($fp, $secret . "\r\n");
            $secret = null;
        } elseif (strpos($line, "$tag ") === 0) {
            if (stripos($line, "$tag OK") !== 0) throw new Exception(substr($line, strlen($tag) + 1));
            return $replies;
        } else {
            $replies[] = array($line, $literals);
        }
    }
}

/** Header fields by lower-case name; long lines are joined. */
function mail_headers($raw) {
    $headers = array();
    foreach (explode("\n", preg_replace('/\r?\n[ \t]+/', ' ', str_replace("\r\n", "\n", $raw))) as $line) {
        $parts = explode(':', $line, 2);
        if (count($parts) === 2 && !isset($headers[strtolower($parts[0])])) $headers[strtolower($parts[0])] = trim($parts[1]);
    }
    return $headers;
}

function mail_utf8($text, $charset = '') {
    $out = false;
    if ($charset !== '' && strcasecmp($charset, 'utf-8') !== 0) $out = @iconv($charset, 'UTF-8//IGNORE', $text);
    if ($out === false) $out = $text;
    return mb_check_encoding($out, 'UTF-8') ? $out : mb_convert_encoding($out, 'UTF-8', 'Windows-1252');
}

function mail_words($value) {
    $out = @iconv_mime_decode($value, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8');
    return mail_utf8($out === false ? $value : $out);
}

/** A parameter of a header, such as the charset or a file name. */
function mail_param($header, $name) {
    if (preg_match('/;\s*' . $name . '\*(?:0\*)?=\s*"?([^";]+)/i', $header, $m) === 1) {
        $parts = explode("'", $m[1], 3);
        return count($parts) === 3 ? mail_utf8(rawurldecode($parts[2]), $parts[0]) : mail_utf8(rawurldecode($m[1]));
    }
    if (preg_match('/;\s*' . $name . '=\s*(?:"([^"]*)"|([^;\s]+))/i', $header, $m) === 1) return mail_words($m[1] !== '' ? $m[1] : (isset($m[2]) ? $m[2] : ''));
    return '';
}

/** Collects the text, the HTML and the file names of a message or one of its parts. */
function mail_parts($raw, &$found, $depth = 0) {
    $split = preg_split('/\r?\n\r?\n/', $raw, 2);
    $headers = mail_headers($split[0]);
    $body = isset($split[1]) ? $split[1] : '';
    // A part may start with an empty line instead of headers.
    if (preg_match('/^\r?\n/', $raw) === 1) {
        $headers = array();
        $body = ltrim($raw, "\r\n");
    }
    $type = isset($headers['content-type']) ? $headers['content-type'] : 'text/plain';
    $disposition = isset($headers['content-disposition']) ? $headers['content-disposition'] : '';
    $kind = strtolower(trim(explode(';', $type)[0]));
    if (strpos($kind, 'multipart/') === 0) {
        $boundary = mail_param($type, 'boundary');
        if ($boundary === '' || $depth > 6) return;
        $parts = preg_split('/(?:^|\r?\n)--' . preg_quote($boundary, '/') . '(?:--)?[ \t]*(?:\r?\n|$)/', $body);
        foreach (array_slice($parts, 1, 40) as $part) {
            if (trim($part) !== '') mail_parts($part, $found, $depth + 1);
        }
        return;
    }
    $name = mail_param($disposition, 'filename');
    if ($name === '') $name = mail_param($type, 'name');
    if ($name !== '' || stripos($disposition, 'attachment') === 0) {
        // Pictures inside a signature are not files the traveller sent.
        if (!(stripos($disposition, 'inline') === 0 || isset($headers['content-id'])) || strpos($kind, 'image/') !== 0) $found['files'][] = clean_line($name !== '' ? $name : 'file', 120);
        return;
    }
    if (($kind !== 'text/plain' && $kind !== 'text/html') || $found[$kind] !== '') return;
    $encoding = isset($headers['content-transfer-encoding']) ? strtolower($headers['content-transfer-encoding']) : '';
    if ($encoding === 'base64') $body = (string) base64_decode(preg_replace('/[^A-Za-z0-9+\/]/', '', $body));
    elseif ($encoding === 'quoted-printable') $body = quoted_printable_decode($body);
    $body = str_replace(array("\r\n", "\r", "\0"), array("\n", "\n", ''), mail_utf8($body, mail_param($type, 'charset')));
    if (strcasecmp(mail_param($type, 'format'), 'flowed') === 0) $body = preg_replace('/(?<!^--)(?<=\S) \n(?=[^>\s])/m', ' ', $body);
    $found[$kind] = $body;
}

function mail_html_text($html) {
    // Mail programs mark the older messages below an answer.
    $cut = preg_split('/<(?:div|blockquote)[^>]+(?:gmail_quote|yahoo_quoted|divRplyFwdMsg|appendonsend|type="cite")/i', $html, 2);
    if (trim(strip_tags($cut[0])) !== '') $html = $cut[0];
    $html = preg_replace('~<(style|script|head)\b.*?</\1>~is', '', $html);
    $html = preg_replace('/\s+/u', ' ', $html);
    $html = preg_replace('~<br\s*/?>|</(?:p|div|tr|li|h\d)>~i', "\n", $html);
    return str_replace("\u{a0}", ' ', html_entity_decode(strip_tags($html), ENT_QUOTES, 'UTF-8'));
}

/** The new part of an answer, without the older emails quoted below it. */
function mail_own_words($text) {
    $lines = explode("\n", $text);
    $end = count($lines);
    foreach ($lines as $i => $line) {
        if (preg_match('/^\s*-{2,}\s*(Original Message|Ursprüngliche Nachricht|Message d\'origine|Mensaje original|Messaggio originale|Orijinal Mesaj|Your message)\s*-{2,}/iu', $line) === 1
            || (preg_match('/^\*?(From|Von|De|Da|Van|Kimden|Gönderen)\s?:\*?\s.+/iu', $line) === 1 && preg_match('/^\*?(Sent|Date|Gesendet|Envoyé|Enviado|Inviato|Verzonden|Tarih|Gönderildi)\s?:/imu', implode("\n", array_slice($lines, $i + 1, 3))) === 1)) {
            $end = $i;
            break;
        }
        // Quoted to the very end; an answer written between quoted lines stays whole.
        if (strpos($line, '>') === 0) {
            $rest = array_filter(array_slice($lines, $i), function ($l) { return trim($l) !== '' && strpos($l, '>') !== 0; });
            if (!$rest) {
                $end = $i;
                break;
            }
        }
    }
    while ($end > 0 && (trim($lines[$end - 1]) === '' || preg_match('/^_{5,}\s*$/', $lines[$end - 1]) === 1)) $end--;
    // "On 3 May, Atlas Global Tours wrote:", which can run over a few lines.
    if ($end < count($lines)) {
        for ($n = 1; $n <= 3 && $end - $n >= 0; $n++) {
            if (trim($lines[$end - $n]) === '') break;
            $intro = implode(' ', array_slice($lines, $end - $n, $n));
            if (preg_match('/:\s*$/', $intro) === 1 && preg_match('/\d/', $intro) === 1 && preg_match('/@|Atlas Global Tours/', $intro) === 1) {
                $end -= $n;
                break;
            }
        }
    }
    $own = trim(preg_replace("/\n{3,}/", "\n\n", implode("\n", array_slice($lines, 0, $end))));
    return $own !== '' ? $own : trim($text);
}

function mail_ids($text) {
    return preg_match_all('/<[^<>\s]{3,250}>/', $text, $m) ? $m[0] : array();
}

/** The records an email can belong to: by the ids of the emails we sent, and by address. */
function mail_index() {
    $ids = array();
    $people = array();
    $add = function ($file, $email, $created, $log) use (&$ids, &$people) {
        $entry = array('file' => $file, 'created' => strtotime($created), 'sent' => array());
        foreach ($log as $item) {
            if (isset($item['mid'])) $ids[$item['mid']] = $file;
            if (isset($item['subject']) && empty($item['in'])) $entry['sent'][] = array(mail_subject($item['subject']), strtotime($item['at']));
        }
        if ($email !== '') $people[strtolower($email)][] = $entry;
    };
    foreach (desk_records('inquiry') as $r) {
        $add(desk_file('inquiry', $r['id']), isset($r['email']) ? $r['email'] : '', $r['createdAt'], isset($r['noteLog']) ? $r['noteLog'] : array());
    }
    foreach (all_bookings() as $file => $r) {
        $b = $r['booking'];
        $email = empty($b['isAdvisorBooking']) ? $b['leadEmail'] : (isset($b['advisorDetails']['advisorEmail']) ? (string) $b['advisorDetails']['advisorEmail'] : '');
        $add($file, $email, $b['createdAt'], isset($b['staffMessages']) ? $b['staffMessages'] : array());
    }
    return array($ids, $people);
}

/** A subject without "Re:" and the like, for comparing. */
function mail_subject($subject) {
    return mb_strtolower(trim(preg_replace('/^(\s*(re|aw|sv|antw|ynt|yan|fw|fwd|wg|tr|rv|rif|odp)\s*(\[\d+\])?\s*:)+/iu', '', $subject)), 'UTF-8');
}

/** The record an email belongs to, or null when it is not for the desk. */
function mail_target($h, $from, $at, $index) {
    list($ids, $people) = $index;
    foreach (mail_ids((isset($h['in-reply-to']) ? $h['in-reply-to'] : '') . ' ' . (isset($h['references']) ? $h['references'] : '')) as $id) {
        if (isset($ids[$id])) return $ids[$id];
    }
    $best = null;
    $score = -1;
    $subject = mail_subject(mail_words(isset($h['subject']) ? $h['subject'] : ''));
    foreach (isset($people[$from]) ? $people[$from] : array() as $entry) {
        if ($entry['created'] > $at) continue;
        // The enquiry whose email has this subject wins, then the newest one.
        $points = $entry['created'];
        foreach ($entry['sent'] as $sent) {
            if ($sent[0] === $subject && $sent[1] <= $at + 60) $points = max($points, 1e11 + $sent[1]);
        }
        if ($points > $score) {
            $score = $points;
            $best = $entry['file'];
        }
    }
    return $best;
}

/** Adds one answer to its enquiry or booking, once. */
function mail_keep($file, $message) {
    $new = false;
    $record = change_record($file, function ($record) use ($message, &$new) {
        if ($record === null) return null;
        $booking = isset($record['booking']);
        $log = $booking ? (isset($record['booking']['staffMessages']) ? $record['booking']['staffMessages'] : array()) : (isset($record['noteLog']) ? $record['noteLog'] : array());
        foreach ($log as $item) {
            if (isset($item['mid']) && $item['mid'] === $message['mid']) return null;
        }
        $new = true;
        $log[] = $message;
        usort($log, function ($a, $b) { return strcmp($a['at'], $b['at']); });
        if ($booking) {
            $record['booking']['staffMessages'] = array_slice($log, -100);
        } else {
            $record['noteLog'] = array_slice($log, -100);
            $record['updatedAt'] = gmdate('c');
        }
        return $record;
    });
    return $new ? $record : null;
}

/**
 * Looks for new answers, at most once a minute for the whole team. Returns the
 * changed records and what the desk should know about the mailbox.
 */
function check_mailbox($cfg) {
    $user = isset($cfg['imap_user']) ? $cfg['imap_user'] : $cfg['smtp_user'];
    $pass = isset($cfg['imap_pass']) ? $cfg['imap_pass'] : $cfg['smtp_pass'];
    $host = isset($cfg['imap_host']) ? $cfg['imap_host'] : preg_replace('/^smtp\./', 'imap.', isset($cfg['smtp_host']) ? $cfg['smtp_host'] : 'smtp.hostinger.com');
    $port = isset($cfg['imap_port']) ? (int) $cfg['imap_port'] : 993;
    $scheme = isset($cfg['imap_scheme']) ? $cfg['imap_scheme'] : 'ssl';
    $file = booking_dir() . '/mailbox_state.json';
    $answer = function ($state, $records = array()) use ($user) {
        return array('records' => $records, 'mailbox' => array('address' => $user, 'checkedAt' => isset($state['checkedAt']) ? $state['checkedAt'] : null, 'problem' => isset($state['problem']) ? $state['problem'] : null));
    };

    $lock = @fopen($file . '.busy', 'c');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) return $answer(read_record($file) ?: array());
    $state = read_record($file) ?: array();
    if (!isset($state['address']) || $state['address'] !== $user) $state = array('address' => $user, 'folders' => array());
    if (isset($state['triedAt']) && $state['triedAt'] > time() - 45 && empty($state['more'])) return $answer($state);
    @set_time_limit(90);
    $state['triedAt'] = time();
    $state['more'] = false;
    $state['problem'] = null;
    $records = array();
    $fp = null;
    $step = 'connect';
    try {
        $fp = @stream_socket_client("$scheme://$host:$port", $errno, $errstr, 10);
        if (!$fp) throw new Exception("Could not connect to $host:$port ($errstr).");
        stream_set_timeout($fp, 20);
        fgets($fp);
        $step = 'login';
        imap_cmd($fp, 'AUTHENTICATE PLAIN', base64_encode("\0$user\0$pass"));
        $step = 'read';
        // Answers can land in the spam folder.
        $folders = array('INBOX');
        foreach (imap_cmd($fp, 'LIST "" "*"') as $reply) {
            if (preg_match('/^\* LIST \(([^)]*)\) (?:"[^"]*"|NIL) "?([^"]+)"?$/i', $reply[0], $m) === 1
                && (stripos($m[1], '\Junk') !== false || preg_match('/(^|[.\/])(junk|spam)$/i', $m[2]) === 1) && count($folders) < 3) $folders[] = $m[2];
        }
        $index = mail_index();
        foreach ($folders as $folder) {
            $validity = '';
            foreach (imap_cmd($fp, 'EXAMINE "' . addcslashes($folder, '"\\') . '"') as $reply) {
                if (preg_match('/UIDVALIDITY (\d+)/', $reply[0], $m) === 1) $validity = $m[1];
            }
            $known = isset($state['folders'][$folder]) ? $state['folders'][$folder] : null;
            $last = $known !== null && $known['validity'] === $validity ? $known['last'] : 0;
            $uids = array();
            foreach (imap_cmd($fp, 'UID SEARCH ' . ($last > 0 ? 'UID ' . ($last + 1) . ':*' : 'SINCE ' . gmdate('j-M-Y', time() - MAIL_DAYS * 86400))) as $reply) {
                if (stripos($reply[0], '* SEARCH') === 0) $uids = array_merge($uids, array_map('intval', preg_split('/\s+/', trim(substr($reply[0], 8)), -1, PREG_SPLIT_NO_EMPTY)));
            }
            $uids = array_values(array_filter($uids, function ($uid) use ($last) { return $uid > $last; }));
            sort($uids);
            if (count($uids) > MAIL_BATCH) {
                $uids = array_slice($uids, 0, MAIL_BATCH);
                $state['more'] = true;
            }
            if (!$uids) {
                $state['folders'][$folder] = array('validity' => $validity, 'last' => $last);
                continue;
            }
            $wanted = array();
            foreach (imap_cmd($fp, 'UID FETCH ' . implode(',', $uids) . ' (UID FLAGS INTERNALDATE BODY.PEEK[HEADER.FIELDS (FROM SUBJECT MESSAGE-ID IN-REPLY-TO REFERENCES AUTO-SUBMITTED)])') as $reply) {
                if (!$reply[1] || preg_match('/UID (\d+)/', $reply[0], $uid) !== 1 || preg_match('/INTERNALDATE "([^"]+)"/', $reply[0], $date) !== 1) continue;
                $h = mail_headers($reply[1][0]);
                $sender = mail_words(isset($h['from']) ? $h['from'] : '');
                $from = preg_match('/<([^<>\s]+@[^<>\s]+)>\s*$/', $sender, $m) === 1 ? strtolower($m[1]) : strtolower(trim($sender));
                // Our own notices about forms and bookings.
                if ($from === strtolower($cfg['smtp_user']) || $from === strtolower($cfg['recipient'])) continue;
                $at = strtotime($date[1]);
                $target = mail_target($h, $from, $at, $index);
                if ($target === null) continue;
                $ids = mail_ids(isset($h['message-id']) ? $h['message-id'] : '');
                $name = trim(preg_replace('/<[^<>]*>\s*$/', '', $sender), " \"'");
                $wanted[(int) $uid[1]] = array($target, array('in' => true, 'subject' => clean_line(mail_words(isset($h['subject']) ? $h['subject'] : ''), 200) ?: '(no subject)',
                    'by' => clean_line($name !== '' ? $name : $from, 120), 'from' => clean_line($from, 254), 'at' => gmdate('c', $at), 'mid' => $ids ? mail_utf8($ids[0]) : "$folder-$validity-{$uid[1]}"));
                // Out-of-office replies, and emails the team has answered from its mailbox.
                if (stripos($reply[0], '\\Answered') !== false || (isset($h['auto-submitted']) && stripos($h['auto-submitted'], 'auto-replied') === 0)) $wanted[(int) $uid[1]][1]['closed'] = true;
                if ($folder !== 'INBOX') $wanted[(int) $uid[1]][1]['spam'] = true;
            }
            foreach ($wanted as $uid => $item) {
                list($target, $message) = $item;
                foreach (imap_cmd($fp, "UID FETCH $uid (UID BODY.PEEK[]<0." . MAIL_BYTES . '>)') as $reply) {
                    if (!$reply[1]) continue;
                    $found = array('text/plain' => '', 'text/html' => '', 'files' => array());
                    mail_parts($reply[1][0], $found);
                    $text = trim($found['text/plain']) !== '' ? $found['text/plain'] : mail_html_text($found['text/html']);
                    $message['text'] = clean_text(mail_own_words($text), 6000);
                    if ($message['text'] === '') $message['text'] = '(This email has no text.)';
                    if ($found['files']) $message['files'] = array_slice($found['files'], 0, 20);
                    $record = mail_keep($target, $message);
                    if ($record !== null) $records[$target] = $record;
                    break;
                }
            }
            $state['folders'][$folder] = array('validity' => $validity, 'last' => max($uids));
        }
        $state['checkedAt'] = gmdate('c');
        @fwrite($fp, "Z LOGOUT\r\n");
    } catch (Exception $e) {
        error_log('[mailbox.php] ' . $e->getMessage());
        $state['problem'] = $step;
    }
    if ($fp) fclose($fp);
    change_record($file, function () use ($state) { return $state; });
    flock($lock, LOCK_UN);
    fclose($lock);
    return $answer($state, $records);
}
