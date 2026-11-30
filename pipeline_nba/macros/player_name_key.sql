{#
    'Kristaps Porziņģis' and 'Kristaps Porzingis Jr.' -> 'kristapsporzingis'.
    translate(), not unaccent(): that is an extension Neon does not enable by default.
#}

{% macro player_name_key(column) %}
    regexp_replace(
        regexp_replace(
            ' ' || translate(
                lower({{ column }}),
                'áàâäãåāăąçćčďđéèêëēėęěğģíìîïīįıķľłĺļñńňņóòôöõøōőřŕšśşșťțúùûüūůűųýÿžźż',
                'aaaaaaaaacccddeeeeeeeeggiiiiiiikllllnnnnoooooooorrssssttuuuuuuuuyyzzz'
            ) || ' ',
            ' (jr|sr|ii|iii|iv|v)\.? ', ' ', 'g'
        ),
        '[^a-z]', '', 'g'
    )
{% endmacro %}
