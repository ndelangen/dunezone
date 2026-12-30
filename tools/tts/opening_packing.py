"""Check which setup cards return to the shared case and which stay private."""

from test import to_python


SHARED_CASE = "More decks and tokens"


class OpeningPacking:
    def test_packing_preserves_hands_hidden_pieces_and_unrelated_cards(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.execute("""
            private = table.remove(hands.White)
            shield(private)
            extra = table.remove(hands.Red)
            extra.zones[1] = spawnObjectData({data={Name="Fog"}})
            spare = pile("dz:traitors", 1)
            table.insert(hands.Green, spare)
            unrelated = pile("dz:traitors-other", 1)
        """)
        self.assertIsNone(g.pack())
        bag = g.find(SHARED_CASE)
        self.assertEqual(bag.getQuantity(), 1)
        deck = bag.data.ContainedObjects[1]
        self.assertEqual(deck.Nickname, "Traitors")
        self.assertEqual(len(deck.ContainedObjects), 3)
        self.assertEqual(deck.ContainedObjects[3].GMNotes, "dz:double-back")
        for piece in (g.private, g.extra, g.spare, g.unrelated, g.supply, g.hands.White[1], g.hands.Red[1]):
            self.assertFalse(piece.isDestroyed())
        self.assertEqual(g.traits(), (5, 5))

    def test_reset_restores_the_original_prints_even_after_choices_were_destroyed_and_reloaded(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.execute("table.remove(hands.White).destruct()")
        self.reload()
        self.act("reset")
        self.assertEqual(g.traits(), (6, 1))
        self.assertEqual(g.supply.getQuantity(), 3)
        deck = g.find("dz:traitors")
        self.assertTrue(deck.is_face_down)
        self.assertEqual((deck.getPosition().x, deck.getPosition().z), (0, 4))
        cards = deck.data.ContainedObjects
        self.assertCountEqual(
            [next(iter(c.CustomDeck.values())).FaceURL.split("/")[-2] for c in cards.values()],
            list("123456"),
        )
        for card in cards.values():
            self.assertIsNone(card.Nickname)
            self.assertEqual(card.GMNotes, "dz:traitors")
            self.assertTrue(next(iter(card.CustomDeck.values())).FaceURL.endswith("face.png?v=two"))

    def test_mixed_piles_stop_destructive_actions_before_anything_is_removed(self):
        g = self.g
        g.begin(6)
        self.execute("""
            left.zones, right.zones = {}, {}
            right.data.ContainedObjects[1].GMNotes = "unrelated"
        """)
        for action in ("reset", "deal"):
            self.act(action, error="mixed")
            self.assertFalse(g.left.isDestroyed() or g.right.isDestroyed())
            self.assertEqual(g.traits(), (5, 2))

    def test_pack_refuses_mixed_piles_then_stores_only_public_cards_on_retry(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.execute("""
            covered = pile("dz:traitors", 2)
            shield(covered)
            away = pile("dz:traitors", 2)
            away.setPosition({7,1,1})
            mixed = pile("dz:traitors", 2)
            mixed.data.ContainedObjects[1].GMNotes = "unrelated"
            for _, item in ipairs({covered,mixed,supply,hands.White[1]}) do item.setPosition({0,1.15,4}) end
        """)
        self.assertIn("mixed", g.pack())
        bag = g.find(SHARED_CASE)
        self.assertEqual(bag.getQuantity(), 0)
        self.assertFalse(g.away.isDestroyed())
        self.g.shield(g.mixed)
        self.assertIsNone(g.pack())
        self.assertEqual(bag.getQuantity(), 1)
        self.assertEqual(len(bag.data.ContainedObjects[1].ContainedObjects), 5)
        for item in (g.covered, g.supply, g.mixed, g.hands.White[1]):
            self.assertEqual((item.getPosition().x, item.getPosition().z), (0, 4))
        self.assertTrue(g.away.isDestroyed())

    def test_skills_have_their_own_budget_and_survive_reload_between_deals(self):
        g = self.g
        g.begin(6)
        self.execute('skills = pile("dz:supply:leaderSkills",5,15)')
        self.act("skills")
        self.reload()
        self.act("skills")
        self.act("deal")
        self.assertEqual(len(g.calls), 4)
        self.assertEqual((len(g.hands.White), len(g.hands.Red)), (4, 4))
        self.assertIsNone(g.pack())
        bag = g.find(SHARED_CASE)
        self.assertEqual(bag.getQuantity(), 2)
        names = {deck.Nickname:len(deck.ContainedObjects) for deck in bag.data.ContainedObjects.values()}
        self.assertEqual(names, {"Traitors": 3, "Leader Skills": 2})

    def test_short_skills_and_mixed_decks_never_partially_deal_or_pack(self):
        g = self.g
        g.begin(6)
        self.execute('skills = pile("dz:supply:leaderSkills",3,15)')
        self.act("skills", error="The Leader Skill deck has 3 cards.")
        self.assertIn("Deal by hand", g.problem)
        self.assertEqual(len(g.calls), 0)
        self.act("deal")
        g.skills.data.ContainedObjects[1].GMNotes = "dz:unrelated"
        self.assertIn("mixed", g.pack())
        self.assertEqual(g.find(SHARED_CASE).getQuantity(), 0)

    def test_retry_combines_a_late_return_with_the_previously_stored_deck(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.assertIsNone(g.pack())
        self.reload()
        self.execute("table.remove(hands.White)")
        self.assertIsNone(g.pack())
        bag = g.find(SHARED_CASE)
        self.assertEqual(bag.getQuantity(), 1)
        self.assertEqual(len(bag.data.ContainedObjects[1].ContainedObjects), 4)
        self.assertEqual((len(g.hands.White), len(g.hands.Red)), (1, 2))

    def test_tts_still_lists_the_destroyed_deck_after_a_deposit(self):
        g = self.g
        g.begin(6)
        g.stage()
        self.execute("""
            local bag = caseModule.ensure()
            local put, objects, last = bag.putObject, getObjects
            bag.putObject = function(piece)
                last = piece
                return put(piece)
            end
            getObjects = function()
                local list = objects()
                if last and last.isDestroyed() then table.insert(list,last) end
                return list
            end
        """)
        self.assertIsNone(g.pack())
        self.assertEqual(g.find(SHARED_CASE).getQuantity(), 1)

    def test_return_during_skill_packing_blocks_advance_until_retry(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.execute("""
            pile("dz:supply:leaderSkills",3,15)
            Wait.frames(function() table.remove(hands.Red) end, 10)
        """)
        self.assertIn("More cards", g.pack())
        self.assertIsNone(g.pack())
        contents = g.find(SHARED_CASE).data.ContainedObjects
        self.assertEqual(len(contents), 2)
        self.assertEqual({d.Nickname:len(d.ContainedObjects) for d in contents.values()},
                         {"Traitors": 4, "Leader Skills": 4})

    def test_simultaneous_manual_returns_combine_once_on_advance(self):
        g = self.g
        g.begin(0)
        self.execute("""
            bag = caseModule.ensure()
            local printer = printToAll
            printToAll = function(problem) error(problem) end
            for i=1,2 do
                assert(not tryObjectEnterContainer(bag,pile("dz:traitors",2,2*i)))
            end
            flush()
            printToAll = printer
        """)
        self.assertEqual(g.bag.getQuantity(), 2)
        self.assertIsNone(g.pack())
        self.assertEqual(g.bag.getQuantity(), 1)
        self.assertEqual(len(g.bag.data.ContainedObjects[1].ContainedObjects), 5)

    def test_interrupted_cover_restores_only_the_temporary_lock(self):
        g = self.g
        g.begin(6)
        self.act("deal")
        self.execute("""
            supply.setLock(true)
            target = find("dz:traitors")
            for _, p in ipairs(getObjects()) do
                if p.type == "Deck" and p.getGMNotes() == "dz:traitors" then target = p end
            end
            target.memo = "original"
            local wait = Wait.condition
            Wait.condition = function() end
            setupCards.pack(play, function() error("Unexpected callback") end)
            flush()
            Wait.condition = wait
        """)
        self.assertTrue(g.target.getLock())
        self.reload()
        self.assertFalse(g.target.getLock())
        self.assertTrue(g.supply.getLock())
        self.assertEqual(g.target.memo, "original")
        self.assertIsNone(g.pack())

    def test_queue_migration_and_later_imports_cannot_reuse_sheet_ids(self):
        g = self.g
        g.begin(6)
        self.execute("""
            local legacy = packet("dz:supply:custom", 2)
            play.queue = {caseModule.case({})}
            play.queue[1].ContainedObjects = {legacy}
        """)
        self.reload()
        deck = g.play.queue[1].ContainedObjects[1]
        self.assertEqual(deck.ContainedObjects[3].GMNotes, "dz:double-back")
        self.execute("""
            local fresh = packet("dz:supply:custom", 1)
            local _, art = next(fresh.CustomDeck)
            fresh.CustomDeck = {[tostring(nextSheet())] = art}
            fresh.CardID = (nextSheet())*100
            external = spawnObjectData({data=fresh})
            bag = caseModule.ensure()
            assert(not tryObjectEnterContainer(bag,external))
            flush()
        """)
        stored = g.bag.data.ContainedObjects[1]
        self.assertNotEqual(stored.DeckIDs[1], stored.DeckIDs[2])

    def test_reload_reserves_the_original_sheets_before_covering_a_deck(self):
        g = self.g
        g.begin(6)
        self.reload()
        g.stage()
        self.assertIsNone(g.pack())
        deck = g.find(SHARED_CASE).data.ContainedObjects[1]
        ids = to_python(deck.DeckIDs)
        self.assertEqual(len(set(ids)), 7)
        for i in ids[:-1]:
            sheet = deck.CustomDeck[str(i // 100)]
            self.assertNotEqual(sheet.FaceURL, sheet.BackURL)

    def test_reload_during_setup_reserves_sheets_in_the_unspawned_queue(self):
        g = self.g
        g.begin(6)
        self.execute('play.queue = {{Name="Bag",ContainedObjects={{CustomDeck={["478"]={}}}}}}')
        self.reload()
        g.play.queue = None
        g.stage()
        self.assertIsNone(g.pack())
        deck = g.find(SHARED_CASE).data.ContainedObjects[1]
        self.assertGreater(deck.DeckIDs[len(deck.DeckIDs)], 47800)

    def test_old_save_with_an_unmarked_private_choice_keeps_it_private(self):
        g = self.g
        g.begin(3)
        g.play.opening.dealt = None
        g.left.setPosition({1: 0, 2: 1, 3: -24})
        self.execute("right.zones = {}")
        self.reload()
        g.stage()
        self.assertFalse(g.left.isDestroyed())
        self.assertIsNone(g.pack())
        self.assertFalse(g.left.isDestroyed())
        bag = g.find(SHARED_CASE)
        self.assertEqual(len(bag.data.ContainedObjects[1].ContainedObjects), 3)

    def test_a_skill_mixed_into_an_unrelated_stack_cannot_enter_the_case(self):
        g = self.g
        g.begin(6)
        g.stage()
        self.execute("""
            play.opening.index = 2
            mixed = group({pile("dz:supply:leaderSkills",1), supply})[1]
        """)
        bag = g.find(SHARED_CASE)
        self.assertFalse(g.tryObjectEnterContainer(bag, g.mixed))
        g.flush()
        self.assertEqual(bag.getQuantity(), 0)
        self.assertEqual(g.mixed.getQuantity(), 4)

    def test_reset_refuses_a_mixed_hidden_stack_or_a_bag_without_destroying_other_pieces(self):
        g = self.g
        g.begin(6)
        self.execute("""
            left.data.ContainedObjects[1].GMNotes = "faction note"
            right.zones = {}
        """)
        self.act("reset", error="mixed")
        self.assertFalse(g.left.isDestroyed() or g.right.isDestroyed())
        self.execute("""
            left.data.ContainedObjects[1].GMNotes = "dz:traitors"
            bag = spawnObjectData({data={Name="Bag",ContainedObjects={
                {Name="Deck",ContainedObjects={{Name="CardCustom",GMNotes="dz:traitors"}}}}}})
        """)
        self.act("reset", error="bag")
        self.assertFalse(g.left.isDestroyed() or g.bag.isDestroyed())
